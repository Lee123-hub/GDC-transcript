"""Run after npm run build, before publishing the generated Pages artifact."""
import json
import os
import re
import xml.etree.ElementTree as ET
from html import unescape
from pathlib import Path
from urllib.parse import urljoin

site = Path('_site')
base = (os.getenv('SITE_URL') or 'https://lee123-hub.github.io/GDC-transcript').rstrip('/') + '/'


def read_json(filename):
    return json.loads((site / 'json' / f'{filename}.json').read_text(encoding='utf-8'))


def check(ok, message):
    if not ok:
        raise ValueError(message)


sitemap = site / 'sitemap.xml'
locations = [node.text for node in ET.parse(sitemap).findall('{*}url/{*}loc')]
urls = set(locations)
check(len(urls) == len(locations) <= 50000, 'Duplicate or too many sitemap URLs')
check(sitemap.stat().st_size < 50_000_000, 'Oversized sitemap')
routes = {f.parent.relative_to(site).as_posix() + '/'
          for f in site.glob('**/index.html') if f.parent != site}
routes.add('')
check({urljoin(base, route) for route in routes} == urls, 'Sitemap and HTML files disagree')

zh = {talk['id'] for talk in read_json('translated_zh')}
expected = set()
for vid in read_json('subtitles'):
    meta = read_json(vid)
    pages = {}
    if not meta['explicit_disallowance']:
        if meta['title'] and meta['title'] != vid:
            pages['en'] = f'en/{vid}/'
        if vid in zh:
            pages['zh_cn'] = f'talks/{vid}/'
    check(meta['pages'] == pages, f'Incorrect reader links for {vid}')
    expected.update(pages.values())

check(expected == {r for r in routes if r.startswith(('talks/', 'en/'))},
      'Missing or stale transcript pages')
titles = set()
linked = set()
categorized = set()
for route in routes:
    html = (site / route / 'index.html').read_text(encoding='utf-8')
    url = urljoin(base, route)
    check(re.findall(r'<link rel="canonical" href="([^"]+)">', html) == [url], url)
    check(html.count('<h1') == 1 and '<title>' in html and '<meta name="description"' in html, url)
    data = json.loads(re.search(r'application/ld\+json">(.+?)</script>', html)[1])
    check(data['name'] not in titles, f'Duplicate page title on {url}')
    titles.add(data['name'])
    check(data['url'] == url and data['description'] and data['name'], url)
    base_tag = re.search('<base href="([^"]+)"', html)
    root = urljoin(url, unescape(base_tag[1])) if base_tag else url
    check(urljoin(root, './') == base, f'Incorrect relative base on {url}')
    if route in expected:
        prefix, vid, _ = route.split('/')
        lang = 'zh_cn' if prefix == 'talks' else 'en'
        check(root == f'{base}?v={vid}&l={lang}', f'Invalid timecode destination on {url}')
        check('<article id="transcript"><p><a href="#t=' in html, f'No transcript on {url}')
        alts = dict(re.findall(r'hreflang="([^"]+)" href="([^"]+)"', html))
        pair = {'en': f'{base}en/{vid}/', 'zh-CN': f'{base}talks/{vid}/'}
        check(alts == (pair if set(pair.values()) <= urls else {}), f'Language mismatch on {url}')
        html = html.split('<article id="transcript">', 1)[0]
    for href in re.findall(r'<a [^>]*href="([^"]+)"', html):
        target = urljoin(root, unescape(href))
        if not target.startswith(base):
            continue
        link = target[len(base):].split('?')[0].split('#')[0]
        check(link in routes, f'Broken link {target} on {url}')
        if route in ('', 'english/'):
            linked.add(link)
        if route.startswith('topics/') and link.startswith('talks/'):
            categorized.add(link)

check(routes <= linked | {''}, 'Orphaned pages outside the two directories')
check(categorized == {f'talks/{vid}/' for vid in zh}, 'Incomplete topic navigation')
size = sum(f.stat().st_size for f in site.rglob('*') if f.is_file())
check(size < 1_000_000_000, 'Artifact exceeds GitHub Pages size limit')
print(f'Checked {len(urls)} URLs, {len(expected)} transcripts, {size / 1_000_000:.1f} MB')
