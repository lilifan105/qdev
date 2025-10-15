# API仕様書

## 1. 概要

### 1.1 ベースURL
```
開発環境: https://dev-api.example.com
本番環境: https://api.example.com
```

### 1.2 認証方式
- 第一段階・第二段階: 認証なし
- 第三段階以降: JWT Bearer Token（Cognito）

### 1.3 共通ヘッダー
```
Content-Type: application/json
Authorization: Bearer {token}  # 第三段階以降
```

### 1.4 共通レスポンス形式

**成功時**:
```json
{
  "status": "success",
  "data": { ... }
}
```

**エラー時**:
```json
{
  "status": "error",
  "error": {
    "code": "ERROR_CODE",
    "message": "エラーメッセージ"
  }
}
```

### 1.5 HTTPステータスコード
- 200: 成功
- 201: 作成成功
- 400: リクエストエラー
- 401: 認証エラー
- 403: 権限エラー
- 404: リソース未存在
- 500: サーバーエラー

---

## 2. 第一段階: 基本CRUD API

### 2.1 インシデント一覧取得

**エンドポイント**: `GET /incidents`

**説明**: インシデント一覧を取得

**クエリパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| page | integer | × | ページ番号（デフォルト: 1） |
| limit | integer | × | 1ページあたりの件数（デフォルト: 20、最大: 100） |
| status | string | × | フィルター: open/closed |

**リクエスト例**:
```
GET /incidents?page=1&limit=20&status=open
```

**レスポンス例**:
```json
{
  "status": "success",
  "data": {
    "incidents": [
      {
        "incident_id": "550e8400-e29b-41d4-a716-446655440000",
        "title": "システムエラー調査",
        "assignee": "山田太郎",
        "due_date": "2024-12-31",
        "status": "open",
        "created_at": "2024-01-01T10:00:00Z",
        "updated_at": "2024-01-01T10:00:00Z"
      }
    ],
    "pagination": {
      "current_page": 1,
      "total_pages": 5,
      "total_count": 100,
      "limit": 20
    }
  }
}
```

---

### 2.2 インシデント詳細取得

**エンドポイント**: `GET /incidents/{incident_id}`

**説明**: 指定したインシデントの詳細を取得

**パスパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| incident_id | string | ○ | インシデントID（UUID） |

**リクエスト例**:
```
GET /incidents/550e8400-e29b-41d4-a716-446655440000
```

**レスポンス例**:
```json
{
  "status": "success",
  "data": {
    "incident_id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "システムエラー調査",
    "assignee": "山田太郎",
    "due_date": "2024-12-31",
    "content": "本番環境でエラーが発生しています。至急調査が必要です。",
    "status": "open",
    "completed_date": null,
    "image_urls": [],
    "created_at": "2024-01-01T10:00:00Z",
    "updated_at": "2024-01-01T10:00:00Z",
    "created_by": "user123"
  }
}
```

**エラーレスポンス例**:
```json
{
  "status": "error",
  "error": {
    "code": "INCIDENT_NOT_FOUND",
    "message": "指定されたインシデントが見つかりません"
  }
}
```

---

### 2.3 インシデント登録

**エンドポイント**: `POST /incidents`

**説明**: 新規インシデントを登録

**リクエストボディ**:
```json
{
  "title": "システムエラー調査",
  "assignee": "山田太郎",
  "due_date": "2024-12-31",
  "content": "本番環境でエラーが発生しています。至急調査が必要です。"
}
```

**バリデーション**:
| フィールド | 必須 | 制約 |
|-----------|------|------|
| title | ○ | 1-100文字 |
| assignee | ○ | 1-50文字 |
| due_date | ○ | YYYY-MM-DD形式、本日以降 |
| content | ○ | 1-5000文字 |

**レスポンス例**:
```json
{
  "status": "success",
  "data": {
    "incident_id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "システムエラー調査",
    "assignee": "山田太郎",
    "due_date": "2024-12-31",
    "content": "本番環境でエラーが発生しています。至急調査が必要です。",
    "status": "open",
    "completed_date": null,
    "image_urls": [],
    "created_at": "2024-01-01T10:00:00Z",
    "updated_at": "2024-01-01T10:00:00Z",
    "created_by": "user123"
  }
}
```

**エラーレスポンス例**:
```json
{
  "status": "error",
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "バリデーションエラー",
    "details": [
      {
        "field": "title",
        "message": "タイトルは必須です"
      }
    ]
  }
}
```

---

### 2.4 インシデント更新

**エンドポイント**: `PUT /incidents/{incident_id}`

**説明**: 既存インシデントを更新

**パスパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| incident_id | string | ○ | インシデントID（UUID） |

**リクエストボディ**:
```json
{
  "title": "システムエラー調査（完了）",
  "assignee": "山田太郎",
  "due_date": "2024-12-31",
  "content": "本番環境でエラーが発生しています。至急調査が必要です。\n→調査完了しました。",
  "status": "closed",
  "completed_date": "2024-01-15"
}
```

**バリデーション**:
| フィールド | 必須 | 制約 |
|-----------|------|------|
| title | ○ | 1-100文字 |
| assignee | ○ | 1-50文字 |
| due_date | ○ | YYYY-MM-DD形式 |
| content | ○ | 1-5000文字 |
| status | ○ | open/closed |
| completed_date | △ | statusがclosedの場合必須、due_date以降 |

**レスポンス例**:
```json
{
  "status": "success",
  "data": {
    "incident_id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "システムエラー調査（完了）",
    "assignee": "山田太郎",
    "due_date": "2024-12-31",
    "content": "本番環境でエラーが発生しています。至急調査が必要です。\n→調査完了しました。",
    "status": "closed",
    "completed_date": "2024-01-15",
    "image_urls": [],
    "created_at": "2024-01-01T10:00:00Z",
    "updated_at": "2024-01-15T15:30:00Z",
    "created_by": "user123"
  }
}
```

---

### 2.5 インシデント削除

**エンドポイント**: `DELETE /incidents/{incident_id}`

**説明**: 指定したインシデントを削除

**パスパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| incident_id | string | ○ | インシデントID（UUID） |

**リクエスト例**:
```
DELETE /incidents/550e8400-e29b-41d4-a716-446655440000
```

**レスポンス例**:
```json
{
  "status": "success",
  "data": {
    "message": "インシデントを削除しました"
  }
}
```

---

## 3. 第二段階: 画像関連API

### 3.1 画像アップロード用URL取得

**エンドポイント**: `POST /incidents/upload-url`

**説明**: S3署名付きURLを生成し、フロントエンドからS3へ直接アップロードするためのURLを返却

**リクエストボディ**:
```json
{
  "file_name": "screenshot.png",
  "content_type": "image/png"
}
```

**バリデーション**:
| フィールド | 必須 | 制約 |
|-----------|------|------|
| file_name | ○ | 拡張子: jpg, jpeg, png, gif |
| content_type | ○ | image/jpeg, image/png, image/gif |

**リクエスト例**:
```
POST /incidents/upload-url
Content-Type: application/json

{
  "file_name": "error_screenshot.png",
  "content_type": "image/png"
}
```

**レスポンス例**:
```json
{
  "status": "success",
  "data": {
    "upload_url": "https://dev-incident-images.s3.ap-northeast-1.amazonaws.com/images/550e8400-e29b-41d4-a716-446655440000.png?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=...",
    "image_url": "https://dev-incident-images.s3.ap-northeast-1.amazonaws.com/images/550e8400-e29b-41d4-a716-446655440000.png",
    "expires_in": 300
  }
}
```

**エラーレスポンス例**:
```json
{
  "status": "error",
  "error": {
    "code": "INVALID_FILE_TYPE",
    "message": "サポートされていないファイル形式です。JPEG、PNG、GIFのみアップロード可能です。"
  }
}
```

**使用方法**:
1. このAPIで署名付きURLを取得
2. フロントエンドから`upload_url`へPUTリクエストで画像をアップロード
3. インシデント登録時に`image_url`を使用

---

### 3.2 インシデント登録（画像付き）

**エンドポイント**: `POST /incidents`

**説明**: 画像URLを含むインシデントを登録

**リクエストボディ**:
```json
{
  "title": "システムエラー調査",
  "assignee": "山田太郎",
  "due_date": "2024-12-31",
  "content": "本番環境でエラーが発生しています。スクリーンショットを添付します。",
  "image_urls": [
    "https://dev-incident-images.s3.ap-northeast-1.amazonaws.com/images/xxx.png",
    "https://dev-incident-images.s3.ap-northeast-1.amazonaws.com/images/yyy.png"
  ]
}
```

**バリデーション**:
| フィールド | 必須 | 制約 |
|-----------|------|------|
| image_urls | × | 配列、最大5件、各URLは有効なS3 URL |

**レスポンス例**:
```json
{
  "status": "success",
  "data": {
    "incident_id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "システムエラー調査",
    "assignee": "山田太郎",
    "due_date": "2024-12-31",
    "content": "本番環境でエラーが発生しています。スクリーンショットを添付します。",
    "status": "open",
    "completed_date": null,
    "image_urls": [
      "https://dev-incident-images.s3.ap-northeast-1.amazonaws.com/images/xxx.png",
      "https://dev-incident-images.s3.ap-northeast-1.amazonaws.com/images/yyy.png"
    ],
    "created_at": "2024-01-01T10:00:00Z",
    "updated_at": "2024-01-01T10:00:00Z",
    "created_by": "system"
  }
}
```

---

### 3.3 インシデント更新（画像付き）

**エンドポイント**: `PUT /incidents/{incident_id}`

**説明**: 画像URLを含むインシデントを更新

**リクエストボディ**:
```json
{
  "title": "システムエラー調査",
  "assignee": "山田太郎",
  "due_date": "2024-12-31",
  "content": "追加の画像を添付しました。",
  "status": "open",
  "image_urls": [
    "https://dev-incident-images.s3.ap-northeast-1.amazonaws.com/images/xxx.png",
    "https://dev-incident-images.s3.ap-northeast-1.amazonaws.com/images/yyy.png",
    "https://dev-incident-images.s3.ap-northeast-1.amazonaws.com/images/zzz.png"
  ]
}
```

**注意**: 画像を削除する場合は、image_urls配列から該当URLを除外して送信

---

## 4. 第三段階: 認証関連（Cognito連携）

### 4.1 認証ヘッダー
```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### 4.2 認証エラー
```json
{
  "status": "error",
  "error": {
    "code": "UNAUTHORIZED",
    "message": "認証が必要です"
  }
}
```

---

## 5. 第四段階: 権限管理

### 5.1 権限エラー
```json
{
  "status": "error",
  "error": {
    "code": "FORBIDDEN",
    "message": "この操作を実行する権限がありません"
  }
}
```

### 5.2 権限チェック
- 読み取り専用ユーザー: GET のみ許可
- 一般ユーザー: 全CRUD操作許可
- 管理者: 全操作 + 分析API許可

---

## 6. 第五段階: 高度な機能API

### 6.1 インシデント検索

**エンドポイント**: `GET /incidents/search`

**クエリパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| keyword | string | × | タイトル・内容で検索 |
| assignee | string | × | 担当者フィルター |
| status | string | × | ステータスフィルター |
| due_date_from | string | × | 期日範囲（開始） |
| due_date_to | string | × | 期日範囲（終了） |
| page | integer | × | ページ番号 |
| limit | integer | × | 件数 |

**リクエスト例**:
```
GET /incidents/search?keyword=エラー&status=open&page=1&limit=20
```

**レスポンス例**:
```json
{
  "status": "success",
  "data": {
    "incidents": [ ... ],
    "pagination": { ... }
  }
}
```

---

### 6.2 分析データ取得

**エンドポイント**: `GET /analytics/dashboard`

**説明**: ダッシュボード用の集計データを取得（管理者のみ）

**クエリパラメータ**:
| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| period | string | × | week/month（デフォルト: week） |

**リクエスト例**:
```
GET /analytics/dashboard?period=week
```

**レスポンス例**:
```json
{
  "status": "success",
  "data": {
    "weekly_counts": [
      { "week": "2024-W01", "count": 15 },
      { "week": "2024-W02", "count": 20 }
    ],
    "status_counts": {
      "open": 45,
      "closed": 55
    },
    "assignee_counts": [
      { "assignee": "山田太郎", "count": 10 },
      { "assignee": "佐藤花子", "count": 8 }
    ],
    "overdue_incidents": [
      {
        "incident_id": "xxx",
        "title": "...",
        "due_date": "2024-01-01",
        "days_overdue": 5
      }
    ]
  }
}
```

---

## 7. エラーコード一覧

| コード | 説明 | HTTPステータス |
|--------|------|---------------|
| VALIDATION_ERROR | バリデーションエラー | 400 |
| INCIDENT_NOT_FOUND | インシデント未存在 | 404 |
| UNAUTHORIZED | 認証エラー | 401 |
| FORBIDDEN | 権限エラー | 403 |
| INTERNAL_ERROR | サーバーエラー | 500 |
| INVALID_FILE_TYPE | 不正なファイル形式 | 400 |
| FILE_TOO_LARGE | ファイルサイズ超過（5MB超） | 400 |
| TOO_MANY_FILES | 添付数超過（5枚超） | 400 |
| UPLOAD_FAILED | S3アップロード失敗 | 500 |
| INVALID_IMAGE_URL | 不正な画像URL | 400 |

---

## 8. レート制限

- 1ユーザーあたり: 100リクエスト/分
- 超過時: HTTPステータス 429

```json
{
  "status": "error",
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "リクエスト制限を超えました。しばらくお待ちください。"
  }
}
```

---

## 9. API実装優先順位

### 第一段階（必須）
1. GET /incidents
2. GET /incidents/{id}
3. POST /incidents
4. PUT /incidents/{id}
5. DELETE /incidents/{id}

### 第二段階
6. POST /incidents/upload-url

### 第五段階
7. GET /incidents/search
8. GET /analytics/dashboard
