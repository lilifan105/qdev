# 画像添付機能 基本設計書

## 1. 概要

### 1.1 目的
インシデント登録・編集時に画像ファイルを添付できる機能を提供する。

### 1.2 対象画像形式
- JPEG (.jpg, .jpeg)
- PNG (.png)
- GIF (.gif)

### 1.3 制約
- 1ファイルあたりの最大サイズ: 5MB
- 1インシデントあたりの最大添付数: 5枚

---

## 2. アーキテクチャ

### 2.1 画像保存方式
**S3バケット + CloudFront（オプション）**

```
フロントエンド
    ↓ (1) 署名付きURL取得リクエスト
Lambda (upload-url)
    ↓ (2) 署名付きURL生成
    ↓
フロントエンド
    ↓ (3) 画像を直接S3にアップロード
S3バケット
    ↓ (4) インシデント登録時にimage_urlsを保存
DynamoDB
```

### 2.2 S3バケット設計

**バケット名**: `{environment}-incident-images`

**ディレクトリ構造**:
```
{environment}-incident-images/
├── images/
│   ├── {uuid}.jpg
│   ├── {uuid}.png
│   └── {uuid}.gif
```

**バケットポリシー**:
- プライベートバケット
- Lambda関数からのアクセスのみ許可
- CloudFront経由での読み取りを許可（オプション）

---

## 3. API設計

### 3.1 署名付きURL取得API

**エンドポイント**: `POST /incidents/upload-url`

**リクエスト**:
```json
{
  "file_name": "screenshot.png",
  "content_type": "image/png"
}
```

**レスポンス**:
```json
{
  "status": "success",
  "data": {
    "upload_url": "https://s3.amazonaws.com/bucket/images/xxx.png?signature=...",
    "image_url": "https://s3.amazonaws.com/bucket/images/xxx.png",
    "expires_in": 300
  }
}
```

**処理フロー**:
1. ファイル名・Content-Typeのバリデーション
2. UUIDでユニークなファイル名を生成
3. S3署名付きURL（PUT用）を生成（有効期限: 5分）
4. 画像取得用URLを生成
5. レスポンス返却

### 3.2 インシデント登録API（画像付き）

**エンドポイント**: `POST /incidents`

**リクエスト**:
```json
{
  "title": "システムエラー調査",
  "assignee": "山田太郎",
  "due_date": "2024-12-31",
  "content": "エラー画面のスクリーンショットを添付します。",
  "image_urls": [
    "https://s3.amazonaws.com/bucket/images/xxx.png",
    "https://s3.amazonaws.com/bucket/images/yyy.png"
  ]
}
```

**バリデーション**:
- image_urls: 配列、最大5件
- 各URLがS3バケット内の有効なURLであること

### 3.3 インシデント更新API（画像付き）

**エンドポイント**: `PUT /incidents/{id}`

**リクエスト**:
```json
{
  "title": "システムエラー調査",
  "assignee": "山田太郎",
  "due_date": "2024-12-31",
  "content": "追加の画像を添付しました。",
  "status": "open",
  "image_urls": [
    "https://s3.amazonaws.com/bucket/images/xxx.png",
    "https://s3.amazonaws.com/bucket/images/yyy.png",
    "https://s3.amazonaws.com/bucket/images/zzz.png"
  ]
}
```

---

## 4. データモデル更新

### 4.1 DynamoDBテーブル

**テーブル名**: `incidents`

**追加フィールド**:
| フィールド名 | 型 | 説明 |
|------------|-----|------|
| image_urls | List | 画像URLの配列（最大5件） |

**更新後のスキーマ例**:
```json
{
  "incident_id": "550e8400-e29b-41d4-a716-446655440000",
  "title": "システムエラー調査",
  "assignee": "山田太郎",
  "due_date": "2024-12-31",
  "content": "エラー内容",
  "status": "open",
  "completed_date": null,
  "image_urls": [
    "https://s3.amazonaws.com/bucket/images/xxx.png",
    "https://s3.amazonaws.com/bucket/images/yyy.png"
  ],
  "created_at": "2024-01-01T10:00:00Z",
  "updated_at": "2024-01-01T10:00:00Z",
  "created_by": "user123"
}
```

---

## 5. セキュリティ設計

### 5.1 S3バケットセキュリティ

**パブリックアクセス**: ブロック

**バケットポリシー**:
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "AWS": "arn:aws:iam::ACCOUNT_ID:role/lambda-execution-role"
      },
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject"
      ],
      "Resource": "arn:aws:s3:::incident-images-bucket/*"
    }
  ]
}
```

### 5.2 署名付きURL

- 有効期限: 5分
- アクション: PutObject のみ
- Content-Type制限: image/jpeg, image/png, image/gif

### 5.3 ファイルバリデーション

**Lambda関数側**:
- ファイル拡張子チェック
- Content-Typeチェック
- ファイル名のサニタイズ

**フロントエンド側**:
- ファイルサイズチェック（5MB以下）
- ファイル形式チェック
- 添付数チェック（5枚以下）

---

## 6. エラーハンドリング

### 6.1 エラーケース

| エラー | HTTPステータス | エラーコード |
|--------|---------------|-------------|
| 不正なファイル形式 | 400 | INVALID_FILE_TYPE |
| ファイルサイズ超過 | 400 | FILE_TOO_LARGE |
| 添付数超過 | 400 | TOO_MANY_FILES |
| S3アップロード失敗 | 500 | UPLOAD_FAILED |
| 不正なURL | 400 | INVALID_IMAGE_URL |

### 6.2 エラーレスポンス例

```json
{
  "status": "error",
  "error": {
    "code": "INVALID_FILE_TYPE",
    "message": "サポートされていないファイル形式です。JPEG、PNG、GIFのみアップロード可能です。"
  }
}
```

---

## 7. コスト試算

### 7.1 S3ストレージコスト

**前提**:
- 1画像あたり平均サイズ: 2MB
- 月間新規インシデント数: 100件
- 1インシデントあたり平均添付数: 2枚

**計算**:
- 月間ストレージ増加: 100件 × 2枚 × 2MB = 400MB
- 年間累積: 400MB × 12ヶ月 = 4.8GB
- S3標準ストレージ: $0.025/GB/月
- 年間コスト: 4.8GB × $0.025 = $0.12/月

### 7.2 データ転送コスト

**前提**:
- 月間画像閲覧数: 1,000回
- 1画像あたり平均サイズ: 2MB

**計算**:
- 月間転送量: 1,000回 × 2MB = 2GB
- データ転送（インターネット向け）: $0.114/GB（最初の10TB）
- 月間コスト: 2GB × $0.114 = $0.23/月

### 7.3 API呼び出しコスト

**前提**:
- 月間署名付きURL生成: 200回
- 月間S3 PUT: 200回
- 月間S3 GET: 1,000回

**計算**:
- PUT/POST: $0.0047/1,000リクエスト
- GET: $0.00037/1,000リクエスト
- 月間コスト: ほぼ無視できる（$0.01未満）

**合計月間コスト**: 約$0.36/月（約50円/月）

---

## 8. CloudFront設定（オプション）

### 8.1 導入メリット
- 画像配信の高速化
- S3への直接アクセス削減
- データ転送コスト削減（場合による）

### 8.2 設定内容

**オリジン**: S3バケット  
**キャッシュ動作**: 
- TTL: 86400秒（24時間）
- 圧縮: 有効

**コスト影響**:
- CloudFront転送: $0.114/GB → $0.085/GB（約25%削減）
- ただし、リクエスト数が少ない場合は効果薄

### 8.3 実装判断
- 第二段階: CloudFrontなしで実装
- 第五段階: アクセス数に応じて導入検討

---

## 9. 実装優先順位

### Phase 1（必須）
1. S3バケット作成
2. Lambda関数（署名付きURL生成）実装
3. DynamoDBスキーマ更新
4. インシデント登録・更新APIの画像対応

### Phase 2（オプション）
5. CloudFront設定
6. 画像削除機能（インシデント削除時）
7. 画像サムネイル生成

---

## 10. 運用設計

### 10.1 画像削除ポリシー

**削除タイミング**:
- インシデント削除時: 関連画像も削除
- 孤立画像の定期クリーンアップ: 月次バッチ

### 10.2 バックアップ

**S3バージョニング**: 有効化  
**ライフサイクルポリシー**:
- 90日後: Glacier移行
- 365日後: 削除

### 10.3 監視

**CloudWatchメトリクス**:
- S3バケットサイズ
- アップロード成功率
- 署名付きURL生成エラー率

**アラート設定**:
- バケットサイズが10GB超過
- エラー率が5%超過

---

## 11. テスト計画

### 11.1 単体テスト
- 署名付きURL生成の正常系・異常系
- ファイル形式バリデーション
- ファイルサイズバリデーション

### 11.2 結合テスト
- フロントエンドからS3への直接アップロード
- 画像付きインシデント登録
- 画像表示

### 11.3 負荷テスト
- 同時アップロード数: 10件
- 大容量ファイル（5MB）のアップロード

---

## 12. マイグレーション計画

### 12.1 既存データ対応

**既存インシデント**:
- image_urls フィールドを空配列で初期化
- マイグレーションスクリプト不要（DynamoDBはスキーマレス）

### 12.2 デプロイ手順

1. S3バケット作成（Terraform）
2. Lambda関数デプロイ
3. API Gateway更新
4. フロントエンドデプロイ
5. 動作確認

---

## 13. 今後の拡張

### 13.1 将来的な機能追加候補
- 画像編集機能（トリミング、注釈）
- 動画ファイル対応
- PDFファイル対応
- 画像OCR（テキスト抽出）
- 画像検索機能
