'use strict';

// Build from the same JSON and SRTs used by the player. Never edit the source catalog.
const fs = require('node:fs');
const path = require('node:path');
const parser = require('../static/vendor/subtitles-parser/subtitles.parser.min.js');
const output = '_site';
const repo = 'https://github.com/Lee123-hub/GDC-transcript';
const defaultUrl = 'https://lee123-hub.github.io/GDC-transcript/';
const base = new URL((process.env.SITE_URL || defaultUrl).replace(/\/+$/, '') + '/');
const read = file => fs.readFileSync(file, 'utf8');
const json = file => JSON.parse(read(file));
const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const absolute = route => new URL(route, base).href;
const languages = { zh_cn: 'zh-CN', en: 'en' };
const name = 'GDC-transcript 中文版';

// Use the original editorial label on every card. Group similar labels for browsing.
const topics = [
    ['level-design', '关卡与世界设计', /关卡|开放世界|地图设计|世界构建/],
    ['animation', '动画与动作', /动画|动作捕捉|角色动作/],
    ['audio', '音乐与声音', /音频|音乐|声音|配乐|音效|配音|声效/],
    ['art', '美术与图形', /美术|图形|渲染|视觉|特效|光影|建模|像素|摄影|绘画/],
    ['narrative', '叙事与写作', /叙事|剧本|写作|剧情|故事|对白|本地化|编剧/],
    ['ai', '人工智能', /人工智能|\bAI\b|机器学习|强化学习/i],
    ['user-experience', '交互与玩家体验', /交互|无障碍|用户|玩家体验|心理|镜头|手感|操控|\bU[IX]\b/i],
    ['programming', '编程与技术', /程序|编程|算法|工具|工程|引擎|技术|网络|物理|数学|数据|测试|架构|虚拟现实/],
    ['business', '发行与运营', /发行|营销|商业|市场|运营|推广|销售|融资|品牌|提案|创业/],
    ['production', '制作与职业发展', /团队|管理|职场|职业|招聘|领导|制作人|工作室|教育/],
    ['postmortems', '复盘与独立开发', /复盘|开发历程|独立|开发经验|幕后/],
    ['game-design', '游戏设计与玩法', /玩法|设计|平衡|机制|系统|规则|战斗|策略|桌游/],
    ['community', '游戏文化与其他主题', /.*/],
];

function head({route, title, description, lang = 'zh_cn', pages = {}, crumbs, id}) {
    const url = absolute(route);
    const locale = languages[lang];
    const data = {
        '@context': 'https://schema.org',
        '@type': id ? 'WebPage' : 'CollectionPage',
        name: title, description, url, inLanguage: locale,
        isPartOf: { '@type': 'WebSite', name, url: base.href },
    };
    if (crumbs) {
        data.breadcrumb = {
            '@type': 'BreadcrumbList',
            itemListElement: crumbs.map(([label, link], index) => ({
                '@type': 'ListItem', position: index + 1, name: label, item: absolute(link),
            })),
        };
    }
    const tags = [
        `<title>${esc(title)}</title>`,
        `<meta name="description" content="${esc(description)}">`,
        `<link rel="canonical" href="${esc(url)}">`,
        `<meta property="og:title" content="${esc(title)}">`,
        `<meta property="og:description" content="${esc(description)}">`,
        `<meta property="og:type" content="website">`,
        `<meta property="og:url" content="${esc(url)}">`,
        `<meta property="og:site_name" content="${name}">`,
        `<meta property="og:locale" content="${lang === 'en' ? 'en_US' : 'zh_CN'}">`,
        `<meta name="twitter:card" content="${id ? 'summary_large_image' : 'summary'}">`,
        `<script type="application/ld+json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>`,
    ];
    if (id) tags.push(`<meta property="og:image" content="https://i.ytimg.com/vi/${id}/hqdefault.jpg">`);
    if (pages.zh_cn && pages.en) {
        for (const [key, link] of Object.entries(pages)) {
            tags.push(`<link rel="alternate" hreflang="${languages[key]}" href="${esc(absolute(link))}">`);
        }
    }
    const token = process.env.GOOGLE_SITE_VERIFICATION;
    if (!route && token) {
        if (!/^[\w-]+$/.test(token)) throw new Error('Use just the HTML verification content value');
        tags.push(`<meta name="google-site-verification" content="${token}">`);
    }
    return tags.join('\n    ');
}

function documentPage(options, body, player) {
    // Fragment-only timecodes resolve to one player URL per video/language.
    const root = '../'.repeat(options.route.split('/').length - 1);
    const baseTag = player ? `<base href="${root}${player}" target="_blank">` : `<base href="${root}">`;
    return `<!doctype html>
<html lang="${languages[options.lang || 'zh_cn']}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    ${baseTag}
    ${head(options)}
    <link href="static/src/css/library.css" rel="stylesheet">
</head>
<body class="library">
${body}
<footer><a href="./" target="_self">${name}</a> · <a href="${repo}">GitHub</a> · <a href="https://github.com/dklassic/GDC-transcript">PeDev &amp; DK Liao</a></footer>
</body>
</html>\n`;
}

function renderTranscript(srt) {
    const cues = parser.fromSrt(srt, true);
    const paragraphs = [];
    let line = '';
    for (const cue of cues) {
        const seconds = Math.floor(cue.startTime / 1000);
        const hours = Math.floor(seconds / 3600);
        const mm = String(Math.floor(seconds / 60) % 60).padStart(2, '0');
        const ss = String(seconds % 60).padStart(2, '0');
        const label = hours ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
        const text = cue.text.replace(/<[^>]*>/g, '').replace(/\n/g, ' ').trim();
        if (!text) continue;
        line += `<a href="#t=${seconds}">[${label}]</a> ${esc(text)} `;
        if (/[.!?。！？]["'”’)]*$/.test(text)) {
            paragraphs.push(line.trim());
            line = '';
        }
    }
    if (line) paragraphs.push(line.trim());
    return paragraphs.map(text => `<p>${text}</p>`).join('\n');
}

function transcriptPage(meta, talk, lang, pages, text, repeated) {
    const zh = lang === 'zh_cn';
    const { id } = meta;
    const route = pages[lang];
    const originalTitle = zh ? talk.zh : meta.title;
    const title = repeated.has(originalTitle) ? `${originalTitle} (${id})` : originalTitle;
    const player = `?v=${id}&amp;l=${lang}`;
    const alternate = zh ? pages.en : pages.zh_cn;
    const group = zh ? [talk.topic[1], `topics/${talk.topic[0]}/`] : ['English transcripts', 'english/'];
    const crumbs = [[zh ? '演讲目录' : 'GDC talks', ''], group, [title, route]];
    const txt = zh ? `translation/zh_cn/transcript/${id}.txt` : `transcript/${id}.txt`;
    const source = fs.existsSync('static/src/' + txt) ? `<a href="${repo}/blob/main/static/src/${txt}">${zh ? '查看纯文本 (.txt)' : 'Plain text (.txt)'}</a>` : '';
    const options = {
        id, route, pages, lang, crumbs,
        title: zh ? `${title}｜GDC 中文逐字稿与字幕` : `${title} | GDC Transcript`,
        description: zh
            ? `阅读 GDC 游戏开发者大会演讲「${title}」的中文逐字稿（${talk.en}）。主题为${talk.category}。点击时间戳可跳转到对应视频片段，支持中英文对照阅读。`
            : `Read the timestamped transcript of the Game Developers Conference talk “${title}”. Follow each timecode to watch the talk with English subtitles.`,
    };
    return documentPage(options, `<header>
    <nav class="crumbs"><a href="./" target="_self">${crumbs[0][0]}</a> / <a href="${group[1]}" target="_self">${group[0]}</a></nav>
    <h1>${esc(title)}</h1>
    <p>${zh ? esc(talk.en) + ' · ' : ''}${id}</p>
    <nav class="actions">
        <a href="${player}" target="_self">${zh ? '带字幕观看视频' : 'Watch with subtitles'}</a>
        ${alternate ? `<a href="${alternate}" target="_self">${zh ? '切换为英文原版逐字稿' : '切换为简体中文逐字稿'}</a>` : ''}
        ${source}
    </nav>
</header>
<main class="reader">
    <p class="hint">${zh ? '点击粉色时间戳，在新标签页从该处播放。' : 'Select a timecode to play from that point in a new tab.'}</p>
    <article id="transcript">${text}</article>
    <a class="back" target="_self" href="${group[1]}">${zh ? '更多' + group[0] + '演讲' : 'Browse English transcripts'} →</a>
</main>`, player);
}

function card(talk) {
    const {id, zh, en, category} = talk;
    return `<article class="talk-card" id="talk-${id}"><div>
<span class="talk-badge">${esc(category)}</span>
<h3 class="talk-title-zh"><a href="talks/${id}/">${esc(zh)}</a></h3>
<div class="talk-title-en" lang="en">${esc(en)} (${id})</div></div>
<div class="talk-actions"><a class="talk-btn talk-btn-primary" href="?v=${id}&amp;l=zh_cn">观看中文字幕</a>
<a class="talk-btn talk-btn-secondary" href="talks/${id}/">中文逐字稿</a></div></article>`;
}

function topicNav(groups, current = '') {
    const items = [['', '全部中文'], ...groups.map(([key, label]) => [`topics/${key}/`, label]), ['english/', 'English']];
    return `<nav class="topic-nav" aria-label="演讲主题">${items.map(([route, label]) =>
        `<a href="${route || './'}"${route === current ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>`;
}

function collection(route, label, list, groups) {
    const en = route === 'english/';
    const options = {
        route, lang: en ? 'en' : 'zh_cn',
        title: en ? 'GDC Talks | English Transcripts' : `${label}｜GDC 演讲中文字幕与逐字稿`,
        description: en ? `Browse ${list.length} English transcripts of Game Developers Conference talks by title, with timestamps and links to subtitled videos.`
            : `按主题浏览 ${list.length} 篇关于${label}的 GDC 中文逐字稿，提供原始英文标题、中文字幕和带时间戳的视频链接。`,
        crumbs: [[en ? 'GDC talks' : '演讲目录', ''], [label, route]],
    };
    const rows = list.map(({id, title, zh, en: original}) => en
        ? `<li><a href="en/${id}/">${esc(title)}</a></li>`
        : `<li><a href="talks/${id}/">${esc(zh)}<small lang="en">${esc(original)}</small></a></li>`);
    return documentPage(options, `<header>
    <a class="crumbs" href="./">← ${en ? 'GDC talks' : '返回演讲目录'}</a>
    <h1>${esc(label)}</h1>
    <p>${en ? `${list.length} talks with timestamps` : `共 ${list.length} 篇中文逐字稿`}</p>
</header>
<main class="collection">
    ${topicNav(groups, route)}
    <ul class="entries">${rows.join('\n')}</ul>
</main>`);
}

function write(file, content) {
    const dest = path.join(output, file);
    fs.mkdirSync(path.dirname(dest), {recursive: true});
    fs.writeFileSync(dest, content);
}

function build() {
    if (!/^https?:$/.test(base.protocol) || base.search || base.hash) throw new Error('Invalid SITE_URL');
    const urls = new Set();
    function page(route, html) {
        if (urls.has(route)) throw new Error(`Duplicate route: ${route}`);
        write(route + 'index.html', html);
        urls.add(route);
    }
    fs.rmSync(output, {recursive: true, force: true});
    fs.cpSync('static', path.join(output, 'static'), {recursive: true});
    for (const file of ['transcript.html', 'API.md', 'README.md', 'ENGLISH_TITLES_CATALOG.md']) {
        fs.copyFileSync(file, path.join(output, file));
    }
    const talks = json('json/translated_zh.json');
    const byId = new Map(talks.map(talk => [talk.id, talk]));
    const english = [];
    const seen = new Set();
    const repeated = new Set();
    for (const title of [...Object.values(json('json/titles.json')), ...talks.map(t => t.zh)]) {
        if (seen.has(title)) repeated.add(title);
        seen.add(title);
    }
    for (const talk of talks) {
        talk.category ||= '游戏设计';
        talk.topic = topics.find(([, , pattern]) => pattern.test(talk.category));
    }
    for (const id of json('json/subtitles.json')) {
        if (!/^[\w-]{11}$/.test(id)) throw new Error(`Invalid video ID: ${id}`);
        const file = `json/${id}.json`;
        const meta = json(file);
        const talk = byId.get(id);
        const pages = {};
        if (!meta.explicit_disallowance) {
            if (meta.title && meta.title !== id) pages.en = `en/${id}/`;
            if (talk) pages.zh_cn = `talks/${id}/`;
        }
        for (const lang of Object.keys(pages)) {
            const src = lang === 'en' ? meta.subtitle : meta.translation.zh_cn;
            const text = renderTranscript(read(src));
            if (!text) throw new Error(`No readable cues in ${src}`);
            page(pages[lang], transcriptPage(meta, talk, lang, pages, text, repeated));
        }
        if (pages.en) english.push({id, title: meta.title});
        write(file, JSON.stringify({...meta, pages}));
    }
    for (const file of ['subtitles', 'titles', 'translated_zh']) {
        write(`json/${file}.json`, read(`json/${file}.json`));
    }
    const groups = topics.filter(topic => talks.some(talk => talk.topic === topic));
    for (const topic of groups) {
        const [slug, label] = topic;
        const route = `topics/${slug}/`;
        page(route, collection(route, label, talks.filter(talk => talk.topic === topic), groups));
    }
    english.sort((a, b) => a.title.localeCompare(b.title, 'en'));
    page('english/', collection('english/', 'GDC English Transcripts', english, groups));
    const intro = `收录 ${talks.length.toLocaleString('en')} 篇中文逐字稿和 ${english.length.toLocaleString('en')} 篇英文逐字稿，支持中英文字幕、原文对照和时间戳跳转。`;
    const home = read('index.html')
        .replace(/<title>.*?<\/title>/, () => head({
            route: '', title: 'GDC 游戏开发者大会中文字幕与逐字稿｜GDC-transcript 中文版',
            description: `按主题浏览 GDC 游戏开发者大会演讲。${intro}`,
        }))
        .replace(/id="catalog-intro">[^<]*/, () => `id="catalog-intro">${intro}`)
        .replace('<!-- catalog-count -->', () => `共 ${talks.length} 篇中文精译`)
        .replace('<!-- topic-nav -->', () => topicNav(groups))
        .replace('<!-- catalog-cards -->', () => talks.map(card).join('\n'));
    page('', home);
    const entries = [...urls].sort().map(route => `  <url><loc>${esc(absolute(route))}</loc></url>`);
    write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`);
    console.log(`Built ${talks.length} Chinese and ${english.length} English transcripts, ${groups.length} topics, ${urls.size} sitemap URLs`);
}

if (require.main === module) build();
module.exports = {renderTranscript, head, card};
