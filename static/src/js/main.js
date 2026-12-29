// main.js — logic for index.html (中文版增强)

const REPO_URL = 'https://github.com/Lee123-hub/GDC-transcript';
const ParamVideoId = 'v';
const ParamTimestamp = 't';
const ParamLanguage = 'l';
const queryString = window.location.search;
const urlParams = new URLSearchParams(queryString);
const videoId = urlParams.get(ParamVideoId);
const requestedLang = urlParams.get(ParamLanguage);
// Old shared links use ?t=; the new readers put playback positions in the fragment.
const fragment = new URLSearchParams(window.location.hash.slice(1));
const startTime = parseInt(urlParams.get(ParamTimestamp) || fragment.get(ParamTimestamp) || '0', 10);

var RedirectByVideoId = function (vid, lang) {
    if (!vid) return;
    const parser = new URL(window.location);
    parser.searchParams.set(ParamVideoId, vid.trim());
    if (lang) {
        parser.searchParams.set(ParamLanguage, lang);
    } else {
        parser.searchParams.delete(ParamLanguage);
    }
    parser.searchParams.delete(ParamTimestamp);
    parser.hash = '';
    window.location = parser.href;
};

let inputVideoId = document.getElementById('video-id');
let buttonGoto = document.getElementById('button-goto');
if (videoId) {
    inputVideoId.value = videoId;
}

function extractVideoId(input) {
    if (!input) return '';
    const trimmed = input.trim();
    const regex = /^(?:https?:\/\/)?(?:www\.)?(?:m\.)?(?:youtu\.be\/|youtube\.com\/(?:(?:watch)?\?(?:.*&)?v(?:i)?=|(?:embed|v|vi|user)\/))([^\?&\"'>]+)/;
    const match = trimmed.match(regex);
    return match ? match[1] : trimmed;
}

buttonGoto.addEventListener('click', function () {
    RedirectByVideoId(extractVideoId(inputVideoId.value));
});

inputVideoId.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
        RedirectByVideoId(extractVideoId(inputVideoId.value));
    }
});

var LanguageName = {
    "zh_cn": "简体中文",
    "en": "English (英文原版)",
    "zh_tw": "繁體中文",
    "ja": "日本語"
};

fetch(`./static/src/translation/language.json`)
    .then(response => response.json())
    .then(data => {
        LanguageName = Object.assign(LanguageName, data);
    })
    .catch(() => {});

var GetLanguageName = function (langcode) {
    return LanguageName[langcode] || langcode;
};

var SetReviewSubtitleLink = function (url) {
    for (const element of document.getElementsByClassName('review-subtitle-link')) {
        element.href = url;
    }
};

var UpdateReviewerStatus = function (reviewer, langcode) {
    if (!reviewer || !reviewer[langcode]) {
        document.getElementById('not-reviewed-yet').style.display = 'inherit';
        document.getElementById('reviewed').style.display = 'none';
    } else {
        document.getElementById('reviewed').style.display = 'inherit';
        document.getElementById('not-reviewed-yet').style.display = 'none';
        document.getElementById('reviewed-by').textContent = `该字幕已由 "${reviewer[langcode]}" 人工校对。`;
    }
};

var UpdateSubtitleSourceLink = function (vid, langcode) {
    if (langcode === 'en') {
        SetReviewSubtitleLink(`${REPO_URL}/blob/main/static/src/subtitle/${vid}.srt`);
    } else {
        SetReviewSubtitleLink(`${REPO_URL}/blob/main/static/src/translation/${langcode}/subtitle/${vid}.srt`);
    }
};

let transcriptPages = {};
var CheckTranscript = function (vid, languageId) {
    const staticPage = transcriptPages[languageId];
    if (staticPage) {
        for (const id of ['not-reviewed-transcript-exists', 'reviewed-transcript-exists']) {
            const link = document.getElementById(id);
            link.href = staticPage;
            link.style.display = 'inherit';
        }
        return;
    }
    const httpRequest = new XMLHttpRequest();
    let transcriptPath = languageId === "en"
        ? `static/src/transcript/${vid}.txt`
        : `static/src/translation/${languageId}/transcript/${vid}.txt`;

    httpRequest.onreadystatechange = function () {
        if (httpRequest.readyState === XMLHttpRequest.DONE) {
            const targetHref = `./transcript.html?v=${encodeURIComponent(vid)}&l=${encodeURIComponent(languageId)}`;
            if (httpRequest.status === 200) {
                document.getElementById("not-reviewed-transcript-exists").style.display = 'inherit';
                document.getElementById("not-reviewed-transcript-exists").href = targetHref;
                document.getElementById("reviewed-transcript-exists").style.display = 'inherit';
                document.getElementById("reviewed-transcript-exists").href = targetHref;
            } else {
                document.getElementById("not-reviewed-transcript-exists").style.display = 'none';
                document.getElementById("reviewed-transcript-exists").style.display = 'none';
            }
        }
    };

    httpRequest.open('GET', transcriptPath, true);
    httpRequest.send(null);
};

// Render translated Chinese talks catalog
function renderChineseCatalog(talks) {
    const grid = document.getElementById('zh-talk-grid');
    const countBadge = document.getElementById('zh-talk-count');
    if (!grid) return;

    countBadge.textContent = `共 ${talks.length} 篇中文精译`;
    grid.innerHTML = '';

    talks.forEach(talk => {
        const card = document.createElement('div');
        card.className = 'talk-card' + (videoId === talk.id ? ' active' : '');

        const top = document.createElement('div');

        const badge = document.createElement('div');
        badge.className = 'talk-badge';
        badge.textContent = talk.category || '游戏设计';
        top.appendChild(badge);

        const zhTitle = document.createElement('div');
        zhTitle.className = 'talk-title-zh';
        zhTitle.textContent = talk.zh;
        top.appendChild(zhTitle);

        const enTitle = document.createElement('div');
        enTitle.className = 'talk-title-en';
        enTitle.textContent = `${talk.en} (${talk.id})`;
        top.appendChild(enTitle);

        const actions = document.createElement('div');
        actions.className = 'talk-actions';

        const playBtn = document.createElement('a');
        playBtn.className = 'talk-btn talk-btn-primary';
        playBtn.href = `./?v=${encodeURIComponent(talk.id)}&l=zh_cn`;
        playBtn.innerHTML = '<i class="fas fa-play mr-1"></i>观看中文字幕';

        const readBtn = document.createElement('a');
        readBtn.className = 'talk-btn talk-btn-secondary';
        readBtn.href = `./transcript.html?v=${encodeURIComponent(talk.id)}&l=zh_cn`;
        readBtn.innerHTML = '<i class="fas fa-book-open mr-1"></i>中文逐字稿';

        actions.appendChild(playBtn);
        actions.appendChild(readBtn);

        card.appendChild(top);
        card.appendChild(actions);
        grid.appendChild(card);
    });
    enableCatalogSearch(grid);
}

function enableCatalogSearch(grid) {
    const input = document.getElementById('catalog-search');
    if (!input) return;
    const cards = Array.from(grid.children);
    const titles = cards.map(card => card.textContent.toLowerCase());
    input.hidden = false;
    input.addEventListener('input', () => {
        const words = input.value.trim().toLowerCase().split(/\s+/);
        let count = 0;
        cards.forEach((card, i) => {
            card.hidden = !words.every(word => titles[i].includes(word));
            if (!card.hidden) count++;
        });
        document.getElementById('zh-talk-count').textContent = `共 ${count} 篇中文精译`;
    });
}

const catalog = document.getElementById('zh-talk-grid');
if (catalog.childElementCount) {
    // Keep the statically linked directory intact. Local source previews still use JSON.
    if (videoId) document.getElementById(`talk-${videoId}`)?.classList.add('active');
    enableCatalogSearch(catalog);
} else {
    fetch(`./json/translated_zh.json`)
        .then(res => {
            if (!res.ok) throw new Error('fallback');
            return res.json();
        })
        .then(data => renderChineseCatalog(data))
        .catch(() => {
            fetch(`./static/src/translation/zh_cn/titles.json`)
                .then(r => r.json())
                .then(dict => {
                    const list = Object.entries(dict).map(([id, info]) => ({
                        id,
                        zh: info.zh,
                        en: info.en,
                        category: info.category
                    }));
                    renderChineseCatalog(list);
                })
                .catch(() => {});
        });
}

var LanguageOptions = {};
var CreateLanguageDropdown = function (selectedKey) {
    const selectContainerElement = document.getElementById('language-choice');
    selectContainerElement.style.display = 'inherit';

    const selectElement = document.getElementById('language-choice-select');
    selectElement.innerHTML = '';

    for (const key of Object.keys(LanguageOptions)) {
        const optionElement = document.createElement('option');
        optionElement.value = key;
        optionElement.text = GetLanguageName(key);
        if (key === selectedKey) {
            optionElement.selected = true;
        }
        selectElement.appendChild(optionElement);
    }
};

var LoadSRT = function (url, callback) {
    const httpRequest = new XMLHttpRequest();
    httpRequest.onreadystatechange = function () {
        if (httpRequest.readyState === XMLHttpRequest.DONE) {
            if (httpRequest.status === 200) {
                let subtitles = parser.fromSrt(httpRequest.responseText, true);
                for (let i in subtitles) {
                    subtitles[i] = {
                        start: subtitles[i].startTime / 1000,
                        end: subtitles[i].endTime / 1000,
                        text: subtitles[i].text
                    };
                }
                callback(subtitles);
            } else {
                console.log("Response status: " + httpRequest.status);
            }
        }
    };
    httpRequest.open('GET', url, true);
    httpRequest.send(null);
};

var LoadVideoMetadata = function (vid, callback) {
    fetch(`./json/${vid}.json`)
        .then(response => {
            if (!response.ok) throw new Error('Metadata not found');
            return response.json();
        })
        .then(data => {
            document.getElementById('permission-github').href = "https://github.com/dklassic/GDC-transcript/issues/new?assignees=&labels=feedback&template=speaker-feedback.md&title=%5Bfeat%5D+" + vid + "+speaker+feedback";
            document.getElementById('permission-google').href = "https://docs.google.com/forms/d/e/1FAIpQLScLEsZcoPCQNm3mm8CTg-vrH7V3UK3MaB3ggBUpUGYKBdmsuw/viewform?usp=pp_url&entry.1807811719=" + vid;
            callback(data);
        })
        .catch(error => {
            console.error('Error fetching video metadata:', error);
            document.getElementById('not-exists').style.display = 'inherit';
            document.getElementById('create-new-issue').href = `${REPO_URL}/issues/new?assignees=&labels=missing+transcript&template=transcript-request.md&title=%5Bfeat%5D+${encodeURIComponent(vid)}+missing+transcript`;
        });
};

if (videoId != null && videoId !== "") {
    let elementVideo = document.getElementById('video');
    let videoWrapper = document.getElementById('video-wrapper');
    videoWrapper.style.display = 'flex';

    let youtubeEmbed = document.createElement('iframe');
    elementVideo.appendChild(youtubeEmbed);
    youtubeEmbed.id = 'embedded_video';
    youtubeEmbed.src = `https://www.youtube.com/embed/${videoId}${startTime > 0 ? '?start=' + startTime : ''}`;
    youtubeEmbed.frameBorder = 0;
    youtubeEmbed.allowFullscreen = true;
    youtubeEmbed.style.height = "100%";
    youtubeEmbed.style.width = "100%";
    youtubeEmbed.style.minHeight = "480px";
    youtubeEmbed.style.minWidth = "853px";

    LoadVideoMetadata(videoId, data => {
        if (data.title || data.title_zh) {
            const infoBox = document.getElementById('current-talk-info');
            infoBox.style.display = 'block';
            document.getElementById('current-talk-title-zh').textContent = data.title_zh || data.title || videoId;
            document.getElementById('current-talk-title-en').textContent = data.title_zh ? `${data.title} (${videoId})` : videoId;
            document.title = `${data.title_zh || data.title} — GDC 演讲字幕与逐字稿`;
        }

        const explicitPermission = data["explicit_permission"];
        const explicitDisallowance = data["explicit_disallowance"];
        const additionalDescription = data["additional_description"];
        if (explicitDisallowance) {
            document.getElementById('explicit-disallowed').style.display = 'inherit';
            document.getElementById('not-reviewed-yet').style.display = "none";
            document.getElementById('reviewed').style.display = "none";
            return;
        } else if (explicitPermission) {
            document.getElementById('info-available').style.display = 'inherit';
            document.getElementById('info-available-content').textContent = additionalDescription;
        } else {
            document.getElementById('info-unavailable').style.display = 'inherit';
        }

        transcriptPages = data.pages || {};
        const reviewer = data["reviewer"];
        const translation = data["translation"] || {};

        // Put zh_cn first if available so Chinese users get Chinese subtitles by default
        LanguageOptions = {};
        if (translation["zh_cn"]) {
            LanguageOptions["zh_cn"] = translation["zh_cn"];
        }
        LanguageOptions["en"] = data["subtitle"];
        for (const [key, value] of Object.entries(translation)) {
            if (key !== "zh_cn") {
                LanguageOptions[key] = value;
            }
        }

        let initialLang = "en";
        if (requestedLang && LanguageOptions[requestedLang]) {
            initialLang = requestedLang;
        } else if (LanguageOptions["zh_cn"]) {
            initialLang = "zh_cn";
        }

        UpdateReviewerStatus(reviewer, initialLang);
        UpdateSubtitleSourceLink(videoId, initialLang);
        CheckTranscript(videoId, initialLang);

        if (Object.keys(LanguageOptions).length > 1) {
            CreateLanguageDropdown(initialLang);
        }

        let video_subtitles = {};
        let youtubeExternalSubtitle = null;

        // Load initial preferred language first so external subtitle attaches immediately in the right language
        LoadSRT(LanguageOptions[initialLang], function (subtitles) {
            video_subtitles[initialLang] = subtitles;
            elementVideo.style.display = 'inherit';
            document.getElementById('video-fullscreen').style.display = 'inherit';
            document.getElementById('video-size').style.display = 'inherit';

            youtubeExternalSubtitle = new YoutubeExternalSubtitle.Subtitle(document.getElementById('embedded_video'), subtitles);

            // Preload other available languages in background
            for (const [langcode, srtFilePath] of Object.entries(LanguageOptions)) {
                if (langcode === initialLang) continue;
                LoadSRT(srtFilePath, function (otherSubs) {
                    video_subtitles[langcode] = otherSubs;
                });
            }

            const selectEl = document.getElementById('language-choice-select');
            if (selectEl) {
                selectEl.addEventListener('change', function () {
                    const lang = this.value;
                    if (video_subtitles[lang]) {
                        youtubeExternalSubtitle.load(video_subtitles[lang]);
                    } else if (LanguageOptions[lang]) {
                        LoadSRT(LanguageOptions[lang], function (loadedSubs) {
                            video_subtitles[lang] = loadedSubs;
                            youtubeExternalSubtitle.load(loadedSubs);
                        });
                    }
                    CheckTranscript(videoId, lang);
                    UpdateSubtitleSourceLink(videoId, lang);
                    UpdateReviewerStatus(reviewer, lang);
                });
            }

            document.getElementById('fullscreen-btn').addEventListener('click', function () {
                const elem = document.getElementById('video');
                if (elem.requestFullscreen) {
                    elem.requestFullscreen();
                } else if (elem.mozRequestFullScreen) {
                    elem.mozRequestFullScreen();
                } else if (elem.webkitRequestFullscreen) {
                    elem.webkitRequestFullscreen();
                } else if (elem.msRequestFullscreen) {
                    elem.msRequestFullscreen();
                }
            });

            document.getElementById('video-size-select').addEventListener('change', function () {
                const size = parseInt(this.value, 10);
                youtubeEmbed.style.minHeight = size + "px";
                youtubeEmbed.style.minWidth = Math.round(size * 16 / 9) + "px";
            });
        });
    });
}
