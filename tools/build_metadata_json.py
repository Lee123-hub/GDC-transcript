# This script is used to generate JSON files for queries on a website.
# All generated JSONs will be placed in the './json/' directory.
# The script will run automatically as part of the GitHub Action workflow.
import csv
import json
import os
import re

subtitle_directory = "./static/src/subtitle"
metadata_directory = "./static/src/metadata"
translation_directory = "./static/src/translation"
video_csv_file = "./tools/video_data_sorted.csv"
zh_titles_file = "./static/src/translation/zh_cn/titles.json"

json_directory = "./json"
subtitles_json = "./json/subtitles.json"
titles_json = "./json/titles.json"
translated_zh_json = "./json/translated_zh.json"
os.makedirs(json_directory, exist_ok=True)

# Load English titles from CSV if available
en_titles = {}
if os.path.isfile(video_csv_file):
    with open(video_csv_file, "r", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            en_titles[row["video_id"]] = row["title"]

# The legacy CSV omits some talks that have already been catalogued.
catalog_file = "ENGLISH_TITLES_CATALOG.md"
if os.path.isfile(catalog_file):
    with open(catalog_file, encoding="utf-8") as catalog:
        for line in catalog:
            row = re.match(r"^\| \d+ \| (.*?) \| `([a-zA-Z0-9_-]{11})` \|", line)
            if row:
                en_titles.setdefault(row[2], row[1].replace(r"\|", "|"))

# Load Chinese translated titles if available
zh_titles = {}
if os.path.isfile(zh_titles_file):
    with open(zh_titles_file, "r", encoding="utf-8") as f:
        zh_titles = json.load(f)

srt_files = sorted(f for f in os.listdir(subtitle_directory) if f.endswith('.srt'))

srt_list = []
video_data_dict = {}
titles_dict = {}

for idx, file_name in enumerate(srt_files):
    file_name_without_ext = os.path.splitext(os.path.basename(file_name))[0]
    full_file_path = os.path.join(subtitle_directory, file_name)

    videoId = file_name_without_ext
    en_title = en_titles.get(videoId, zh_titles.get(videoId, {}).get("en", videoId))
    zh_title = zh_titles.get(videoId, {}).get("zh", "")
    titles_dict[videoId] = en_title

    file_metadata = os.path.join(metadata_directory, file_name_without_ext + ".meta")
    reviewer = ""
    explicit_permission = False
    explicit_disallowance = False
    additional_description = ""
    if os.path.isfile(file_metadata):
        try:
            with open(file_metadata, 'r', encoding='utf-8') as file:
                srt_metadata = json.load(file)
                if 'reviewer' in srt_metadata:
                    reviewer = srt_metadata["reviewer"]
                if 'explicit_permission' in srt_metadata:
                    explicit_permission = srt_metadata["explicit_permission"]
                if 'explicit_disallowance' in srt_metadata:
                    explicit_disallowance = srt_metadata["explicit_disallowance"]
                if 'additional_description' in srt_metadata:
                    additional_description = srt_metadata["additional_description"]
        except (json.JSONDecodeError, IOError) as e:
            print(f"Can't load {file_metadata} as a JSON file: {e}")

    video_data = {
        "id": videoId,
        "title": en_title,
        "title_zh": zh_title,
        "subtitle": full_file_path,
        "reviewer": reviewer,
        "explicit_permission": explicit_permission,
        "explicit_disallowance": explicit_disallowance,
        "additional_description": additional_description,
        "translation": {},
    }
    video_data_dict[str(videoId)] = video_data
    srt_list.append(videoId)

# Iterate all language directories.
subdirInTranslation = sorted(f.path for f in os.scandir(translation_directory) if f.is_dir())
for lang_dir in subdirInTranslation:
    lang = os.path.basename(lang_dir)
    lang_subtitle_directory = os.path.join(lang_dir, "subtitle")
    if os.path.isdir(lang_subtitle_directory):
        lang_srt_files = sorted(f for f in os.listdir(lang_subtitle_directory) if f.endswith('.srt'))
        for file_name in lang_srt_files:
            videoId = os.path.splitext(os.path.basename(file_name))[0]
            if str(videoId) in video_data_dict:
                video_data_dict[str(videoId)]["translation"][str(lang)] = os.path.join(lang_subtitle_directory, file_name)
            else:
                print(f"Warning: translation found for {videoId} ({lang}) but no base subtitle exists — skipping.")

# Build Chinese translated talks catalog
translated_zh_list = []
for vid, info in zh_titles.items():
    metadata = video_data_dict.get(vid)
    if (metadata and not metadata["explicit_disallowance"]
            and "zh_cn" in metadata["translation"] and info.get("zh", "").strip()):
        translated_zh_list.append({
            "id": vid,
            "zh": info.get("zh", ""),
            "en": info.get("en") or titles_dict.get(vid, vid),
            "category": info.get("category", "游戏设计")
        })

# Export jsons
for videoId, video_data in video_data_dict.items():
    video_json = os.path.join(json_directory, videoId + ".json")
    with open(video_json, "w", encoding="utf-8") as outfile:
        json.dump(video_data, outfile, ensure_ascii=False)

with open(subtitles_json, "w", encoding="utf-8") as outfile:
    json.dump(srt_list, outfile, ensure_ascii=False)

with open(titles_json, "w", encoding="utf-8") as outfile:
    json.dump(titles_dict, outfile, ensure_ascii=False)

with open(translated_zh_json, "w", encoding="utf-8") as outfile:
    json.dump(translated_zh_list, outfile, ensure_ascii=False, indent=2)

print(f"Created {subtitles_json} ({len(srt_list)} videos), {titles_json}, and {translated_zh_json} ({len(translated_zh_list)} zh_cn talks)")
