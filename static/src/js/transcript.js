// transcript.js — logic for transcript.html (支持中英文标点分段与语言切换)

const REPO_URL = 'https://github.com/Lee123-hub/GDC-transcript';
const ParamVideoId = 'v';
const ParamLanguage = 'l';
const queryString = window.location.search;
const urlParams = new URLSearchParams(queryString);
const videoId = urlParams.get(ParamVideoId);
const language = urlParams.get(ParamLanguage) || 'zh_cn';

let elementTranscript = document.getElementById('transcript');
let elementTranscriptBox = document.getElementById('transcript-box');

function formatTimecode(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    const mm = String(minutes).padStart(2, '0');
    const ss = String(seconds).padStart(2, '0');

    if (hours > 0) {
        return `${hours}:${mm}:${ss}`;
    }
    return `${mm}:${ss}`;
}

function videoUrlAtTime(seconds) {
    return `./?v=${encodeURIComponent(videoId)}&t=${seconds}&l=${encodeURIComponent(language)}`;
}

function parseSRT(srtText) {
    return parser.fromSrt(srtText, true);
}

function renderCuesWithTimecodes(cues) {
    const container = elementTranscript;
    container.innerHTML = '';

    let currentParagraph = document.createElement('p');
    container.appendChild(currentParagraph);

    cues.forEach((cue, index) => {
        const startSeconds = Math.floor(cue.startTime / 1000);
        const timecodeText = formatTimecode(cue.startTime);

        const timecodeLink = document.createElement('a');
        timecodeLink.href = videoUrlAtTime(startSeconds);
        timecodeLink.target = '_blank';
        timecodeLink.className = 'timecode-link';
        timecodeLink.textContent = `[${timecodeText}]`;
        timecodeLink.title = '点击跳转到该视频对应时间点观看';

        const cueText = cue.text.replace(/<[^>]*>/g, '').replace(/\n/g, ' ').trim();

        currentParagraph.appendChild(timecodeLink);
        currentParagraph.appendChild(document.createTextNode(' ' + cueText + ' '));

        // Start a new paragraph after English (. ! ?) or Chinese (。 ！ ？) sentence endings
        if (/[.!?。！？]["'”’)]*$/.test(cueText) && index < cues.length - 1) {
            currentParagraph = document.createElement('p');
            container.appendChild(currentParagraph);
        }
    });

    container.querySelectorAll('p:empty').forEach(el => el.remove());
}

var LoadSRTAsTranscript = function (srtUrl, txtUrl) {
    const httpRequest = new XMLHttpRequest();

    httpRequest.onreadystatechange = function () {
        if (httpRequest.readyState === XMLHttpRequest.DONE) {
            if (httpRequest.status === 200) {
                elementTranscriptBox.style.display = 'block';
                elementTranscript.style.display = 'inherit';
                document.getElementById("transcript-exists").style.display = 'flex';
                document.getElementById("video-link").href = `./?v=${encodeURIComponent(videoId)}&l=${encodeURIComponent(language)}`;
                document.getElementById("transcript-link").href = txtUrl;

                const cues = parseSRT(httpRequest.responseText);
                renderCuesWithTimecodes(cues);
            } else {
                console.log("Response status: " + httpRequest.status);
                document.getElementById("transcript-not-exists").style.display = 'inherit';
            }
        }
    };

    httpRequest.open('GET', srtUrl, true);
    httpRequest.send(null);
};

if (videoId != null && videoId !== "") {
    // Old README links and bookmarks resolve via the deployed manifest.
    // Keep the original JavaScript reader for other languages and source previews.
    fetch(`./json/${encodeURIComponent(videoId)}.json`)
        .then(r => r.ok ? r.json() : null)
        .then(meta => {
            if (meta?.explicit_disallowance) {
                document.getElementById('transcript-not-exists').style.display = 'inherit';
                return;
            }
            const page = meta?.pages?.[language];
            if (typeof page === 'string') {
                window.location.replace(page + window.location.hash);
                return;
            }
            loadLegacyTranscript();
            if (meta) {
                const titleZh = meta.title_zh || meta.title || videoId;
                document.getElementById('talk-title-zh').textContent = titleZh;
                if (meta.title_zh && meta.title) {
                    document.getElementById('talk-title-en').textContent = `${meta.title} (${videoId}) · 点击段落中的粉色时间戳 [MM:SS] 可直接跳转到对应视频时刻`;
                }
                document.title = `${titleZh} — GDC 演讲逐字稿`;

                const switchLink = document.getElementById('switch-lang-link');
                const switchBtn = document.getElementById('switch-lang-btn');
                if (language === 'zh_cn') {
                    switchLink.style.display = 'inline-block';
                    switchLink.href = `./transcript.html?v=${encodeURIComponent(videoId)}&l=en`;
                    switchBtn.textContent = '切换为英文原版逐字稿';
                } else if (meta.translation && meta.translation.zh_cn) {
                    switchLink.style.display = 'inline-block';
                    switchLink.href = `./transcript.html?v=${encodeURIComponent(videoId)}&l=zh_cn`;
                    switchBtn.textContent = '切换为简体中文逐字稿';
                }
            }
        })
        .catch(loadLegacyTranscript);
}

function loadLegacyTranscript() {
    let srtPath = "";
    let txtUrl = "";

    if (language === "en") {
        srtPath = `static/src/subtitle/${videoId}.srt`;
        txtUrl = `${REPO_URL}/blob/main/static/src/transcript/${videoId}.txt`;
    } else {
        srtPath = `static/src/translation/${language}/subtitle/${videoId}.srt`;
        txtUrl = `${REPO_URL}/blob/main/static/src/translation/${language}/transcript/${videoId}.txt`;
    }

    LoadSRTAsTranscript(srtPath, txtUrl);
}
