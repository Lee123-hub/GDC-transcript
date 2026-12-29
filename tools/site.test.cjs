'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {renderTranscript, head, card} = require('./build_site.cjs');

const srt = '1\r\n00:00:08,507 --> 00:00:09,000\r\nA & B。\r\n\r\n' +
    '2\r\n01:02:03,123 --> 01:02:04,000\r\n<i>中文</i>\r\n第二行！\r\n';

test('renders readable paragraphs, escaped text and exact second offsets', () => {
    assert.equal(renderTranscript(srt),
        '<p><a href="#t=8">[00:08]</a> A &amp; B。</p>\n' +
        '<p><a href="#t=3723">[1:02:03]</a> 中文 第二行！</p>');
});

test('treats external titles as data in HTML attributes, text and JSON-LD', () => {
    const title = 'A "quote" & </script><b>标题</b>';
    const html = head({route: 'talks/abcdefghijk/', title, description: title});
    assert.equal(html.match(/<\/script>/g).length, 1);
    assert.equal(JSON.parse(html.match(/application\/ld\+json">(.+?)<\/script>/)[1]).name, title);
    const article = card({id: 'abcdefghijk', zh: title, en: title, category: title});
    assert.ok(!article.includes('<b>') && article.includes('&amp;'));
});

test('new translation, title corrections, missing translation and opt-out rebuild cleanly', t => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'gdc-site-test-'));
    t.after(() => fs.rmSync(cwd, {recursive: true, force: true}));
    const put = (filename, content) => {
        const file = path.join(cwd, filename);
        fs.mkdirSync(path.dirname(file), {recursive: true});
        fs.writeFileSync(file, content);
    };
    const get = file => fs.readFileSync(path.join(cwd, '_site', file), 'utf8');
    const id = '4RlpMhBKNr0';
    const zh = 'static/src/translation/zh_cn';
    const env = {...process.env, SITE_URL: 'https://example.org/project', GOOGLE_SITE_VERIFICATION: 'test_token'};
    const build = () => {
        for (const [command, script] of [['python3', 'build_metadata_json.py'], [process.execPath, 'build_site.cjs'], ['python3', 'check_site.py']]) {
            execFileSync(command, [path.join(__dirname, script)], {cwd, env});
        }
    };
    for (const file of ['index.html', 'transcript.html']) {
        put(file, fs.readFileSync(path.join(__dirname, '..', file)));
    }
    for (const file of ['README.md', 'API.md', 'ENGLISH_TITLES_CATALOG.md']) put(file, '');
    put('tools/video_data_sorted.csv', `video_id,title\n${id},Test talk\n`);
    put(`static/src/subtitle/${id}.srt`, srt);
    const rename = zhTitle => put(`${zh}/titles.json`, JSON.stringify({[id]: {zh: zhTitle, en: 'Test talk', category: '关卡设计'}}));
    rename('第一版');
    build();
    assert.ok(!get('sitemap.xml').includes('/talks/'));
    assert.ok(get('index.html').includes('content="test_token"'));
    put(`${zh}/subtitle/${id}.srt`, srt);
    build();
    const page = `talks/${id}/`;
    assert.ok(get('sitemap.xml').includes(`https://example.org/project/${page}</loc>`));
    assert.ok(get('index.html').includes(`href="${page}"`));
    assert.ok(get(page + 'index.html').includes('中文 第二行'));
    assert.ok(get(`en/${id}/index.html`).includes('hreflang="zh-CN"'));
    rename('第二版');
    build();
    assert.ok(get(page + 'index.html').includes('<h1>第二版</h1>'));
    put(`static/src/metadata/${id}.meta`, '{"explicit_disallowance":true}');
    build();
    assert.ok(!get('sitemap.xml').includes(id));
    assert.ok(!fs.existsSync(path.join(cwd, '_site', page)));
});
