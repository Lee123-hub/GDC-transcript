# 静态 JSON 接口文档（API）

前端页面通过读取部署时由 [`tools/build_metadata_json.py`](tools/build_metadata_json.py) 自动生成的静态 JSON 文件获取视频、标题与多语言翻译信息。

## 获取全部已收录视频 ID

```http
GET /json/subtitles.json
```

### 返回示例
```json
["7rqfbvnO_H0", "WggIdtrqgKg", "..."]
```

## 获取已翻译中文精选演讲列表

```http
GET /json/translated_zh.json
```

### 返回示例
```json
[
  {
    "id": "7rqfbvnO_H0",
    "zh": "《杀戮尖塔》：数据驱动的设计与平衡",
    "en": "Slay the Spire: Metrics Driven Design and Balance",
    "category": "核心玩法与平衡"
  }
]
```

## 按视频 ID 获取单场演讲元数据

```http
GET /json/<video_id>.json
```

| 参数 | 类型 | 说明 |
| :--- | :--- | :--- |
| `video_id` | `string` | **必填**，11 位 YouTube 视频 ID |

### 返回示例
```json
{
  "id": "7rqfbvnO_H0",
  "title": "Slay the Spire: Metrics Driven Design and Balance",
  "title_zh": "《杀戮尖塔》：数据驱动的设计与平衡",
  "subtitle": "./static/src/subtitle/7rqfbvnO_H0.srt",
  "reviewer": "",
  "explicit_permission": false,
  "explicit_disallowance": false,
  "additional_description": "",
  "translation": {
    "zh_cn": "./static/src/translation/zh_cn/subtitle/7rqfbvnO_H0.srt"
  }
}
```

## 获取视频 ID 到英文标题的字典映射

```http
GET /json/titles.json
```

### 返回示例
```json
{
  "7rqfbvnO_H0": "Slay the Spire: Metrics Driven Design and Balance"
}
```
