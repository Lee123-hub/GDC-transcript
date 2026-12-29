# GDC 静态目录与搜索收录

推送到 `main` 后，GitHub Actions 从该提交重建站点、检查网址和正文，再将 `_site/` 发布到 GitHub Pages。生成结果不提交到仓库。连续推送时，正在发布的版本会正常完成，排队中的旧版本可能被最新提交代替。最新提交包含此前已合入的译文。

## 翻译发布

保持现有流程。为已收录的英文演讲添加以下文件，视频 ID 的大小写要一致。

- `static/src/translation/zh_cn/subtitle/<ID>.srt` 提供带时间戳的中文正文。
- `static/src/translation/zh_cn/titles.json` 提供 `zh`、`en` 和 `category`。没有中文标题或字幕时不会发布该中文页面。
- `static/src/translation/zh_cn/transcript/<ID>.txt` 用于纯文本链接。缺少 TXT 时，网页仍能从 SRT 生成。
- README 可继续使用原来的 `transcript.html?v=<ID>&l=zh_cn` 链接。旧网址会通过对应的视频元数据跳转到新页面。

中文页面的路径为 `talks/<ID>/`，英文页面为 `en/<ID>/`。改译名不会改变网址。主题页按原始分类文字自动归类，规则在 `tools/build_site.cjs` 的 `topics` 中。新分类没有匹配时会出现在“游戏文化与其他主题”。讲者明确拒绝公开的演讲不会生成阅读页或进入站点地图。

## 本地检查

在仓库根目录运行，使用 Node.js 22 和 Python 3.12。`npm ci` 会重装本地依赖，建议在单独的工作目录里执行。

```sh
npm ci
npm test
npm run build
python3 tools/check_site.py
python3 -m http.server 8000 --directory _site
```

打开 [本地预览](http://localhost:8000/)。每次构建都会清空 `_site/`，请勿在里面保存源文件。发布使用 GitHub Pages 提供的 `SITE_URL`，本地默认使用正式站网址生成 canonical 和 sitemap。原始播放器、旧版阅读器和 JSON 接口继续可用，部署后的单场演讲 JSON 额外提供 `pages` 字段，按语言返回相对站点根目录的静态阅读页路径。

## 连接 Google Search Console

1. 在 [Search Console](https://search.google.com/search-console/) 添加网址前缀 `https://lee123-hub.github.io/GDC-transcript/`，保留大小写和末尾斜杠。已经验证过可跳至第 3 步。
2. 选择 HTML 标记验证。将标记中 `content` 的值保存为 [GitHub Actions 仓库变量](https://github.com/Lee123-hub/GDC-transcript/settings/variables/actions) `GOOGLE_SITE_VERIFICATION`。手动运行 [Pages 部署工作流](https://github.com/Lee123-hub/GDC-transcript/actions/workflows/deploy.yml)，或等待下一次代码推送。部署完成后返回 Google 点击验证，后续保留该变量。
3. 在“站点地图”提交 [sitemap.xml](https://lee123-hub.github.io/GDC-transcript/sitemap.xml)。以后保持地址不变，新增和修订译文由构建流程自动处理。
4. 使用“网址检查”查看首页和一篇中文逐字稿的收录状态，并检查 Google 选择的规范网址。站点地图提供发现入口，Google 决定实际抓取和收录时间。

项目位于域名的子路径下。Google 只检查域名根目录的 `/robots.txt`，因此本项目不在子路径放置该文件。如以后对域名根目录单独配置抓取规则，需允许访问本站、样式和脚本。
