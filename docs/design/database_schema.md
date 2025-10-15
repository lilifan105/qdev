# データベーススキーマ設計

## 1. データベース選定: DynamoDB

**選定理由**:
- サーバーレス構成との親和性
- 運用負荷が低い
- コスト効率が良い（小規模時）

---

## 2. incidents テーブル

### 2.1 基本構造
```
テーブル名: incidents
Partition Key: incident_id (String)
Billing Mode: オンデマンド
```

### 2.2 属性定義

| 属性名 | 型 | 必須 | 説明 |
|--------|-----|------|------|
| incident_id | String | ○ | UUID |
| title | String | ○ | タイトル（最大100文字） |
| assignee | String | ○ | 担当者名 |
| due_date | String | ○ | 期日（YYYY-MM-DD） |
| content | String | ○ | 内容（最大5000文字） |
| status | String | ○ | open/closed |
| completed_date | String | - | 完了日（YYYY-MM-DD） |
| image_urls | List | - | 画像URL配列（最大5件） |
| created_at | String | ○ | ISO 8601形式 |
| updated_at | String | ○ | ISO 8601形式 |
| created_by | String | ○ | ユーザーID |

### 2.3 GSI（第五段階）

**GSI-1: status-due_date-index**
```
Partition Key: status
Sort Key: due_date
用途: ステータス別検索、リマインド対象抽出
```

**GSI-2: assignee-created_at-index**
```
Partition Key: assignee
Sort Key: created_at
用途: 担当者別検索
```

---

## 3. analytics テーブル（第五段階）

### 3.1 基本構造
```
テーブル名: analytics
Partition Key: metric_type (String)
Sort Key: date (String)
```

### 3.2 属性定義

| 属性名 | 型 | 必須 | 説明 |
|--------|-----|------|------|
| metric_type | String | ○ | weekly_count/status_count等 |
| date | String | ○ | YYYY-MM-DD |
| value | Number | ○ | 集計値 |
| details | Map | - | 詳細データ |

---

## 4. サンプルデータ

### incidents テーブル
```json
{
  "incident_id": "550e8400-e29b-41d4-a716-446655440000",
  "title": "システムエラー調査",
  "assignee": "山田太郎",
  "due_date": "2024-12-31",
  "content": "本番環境でエラーが発生しています。",
  "status": "open",
  "completed_date": null,
  "image_urls": [
    "https://dev-incident-images.s3.ap-northeast-1.amazonaws.com/images/550e8400.png",
    "https://dev-incident-images.s3.ap-northeast-1.amazonaws.com/images/660e9500.jpg"
  ],
  "created_at": "2024-01-01T10:00:00Z",
  "updated_at": "2024-01-01T10:00:00Z",
  "created_by": "user123"
}
```

---

## 5. インデックス戦略

### 5.1 第一段階
- Partition Key のみ（incident_id）
- 一覧取得は Scan 操作

### 5.2 第五段階
- GSI-1: ステータスフィルター、期日検索
- GSI-2: 担当者フィルター

---

## 6. 容量設計

**想定データ量**:
- インシデント数: 10,000件/年
- 1件あたり: 約2KB
- 年間容量: 約20MB

**コスト見積もり**:
- ストレージ: $0.25/GB/月 → 約$0.005/月
- リクエスト: 10万R/W → 約$1.25/月
