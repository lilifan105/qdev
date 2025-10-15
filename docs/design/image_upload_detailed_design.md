# 画像添付機能 詳細設計書

## 1. S3バケット詳細設計

### 1.1 バケット構成

**バケット名**: `{environment}-incident-images-{account-id}`

**リージョン**: ap-northeast-1（東京）

**バージョニング**: 有効

**暗号化**: AES-256（SSE-S3）

**ライフサイクルポリシー**:
```json
{
  "Rules": [
    {
      "Id": "ArchiveOldImages",
      "Status": "Enabled",
      "Transitions": [
        {
          "Days": 90,
          "StorageClass": "GLACIER"
        }
      ],
      "Expiration": {
        "Days": 365
      }
    }
  ]
}
```

### 1.2 バケットポリシー

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowLambdaAccess",
      "Effect": "Allow",
      "Principal": {
        "AWS": "arn:aws:iam::ACCOUNT_ID:role/lambda-incidents-role"
      },
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject"
      ],
      "Resource": "arn:aws:s3:::BUCKET_NAME/images/*"
    }
  ]
}
```

### 1.3 CORS設定

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedOrigins": [
      "http://localhost:3000",
      "https://your-frontend-domain.com"
    ],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }
]
```

---

## 2. 画像アップロード/ダウンロードフロー詳細設計

### 2.1 アップロードフロー

```
[フロントエンド]
    ↓ (1) ファイル選択
    ↓ (2) クライアント側バリデーション
    ↓     - ファイル形式チェック（JPEG/PNG/GIF）
    ↓     - ファイルサイズチェック（5MB以下）
    ↓
    ↓ (3) POST /incidents/upload-url
    ↓     Request: { file_name, content_type }
    ↓
[Lambda: upload-url]
    ↓ (4) サーバー側バリデーション
    ↓ (5) UUID生成（ファイル名）
    ↓ (6) S3署名付きURL生成（PUT用、有効期限5分）
    ↓ (7) Response: { upload_url, image_url, expires_in }
    ↓
[フロントエンド]
    ↓ (8) PUT {upload_url}
    ↓     Headers: { Content-Type: image/xxx }
    ↓     Body: Binary data
    ↓
[S3]
    ↓ (9) 画像保存
    ↓ (10) 200 OK
    ↓
[フロントエンド]
    ↓ (11) image_urlを保持
    ↓ (12) インシデント登録/更新時にimage_urlsに含める
    ↓
[Lambda: create/update]
    ↓ (13) DynamoDBにimage_urls保存
```

### 2.2 ダウンロード（表示）フロー

```
[フロントエンド]
    ↓ (1) GET /incidents/{id}
    ↓
[Lambda: get]
    ↓ (2) DynamoDBからインシデント取得
    ↓ (3) Response: { ..., image_urls: [...] }
    ↓
[フロントエンド]
    ↓ (4) <img src={image_url} />でS3から直接取得
    ↓
[S3]
    ↓ (5) 画像データ返却
```

### 2.3 削除フロー

```
[フロントエンド]
    ↓ (1) 編集画面で画像削除ボタンクリック
    ↓ (2) image_urls配列から該当URLを削除
    ↓ (3) PUT /incidents/{id}
    ↓     Request: { ..., image_urls: [残りのURL] }
    ↓
[Lambda: update]
    ↓ (4) DynamoDBのimage_urls更新
    ↓ (5) 削除された画像URLをログ出力
    ↓     （実際のS3削除は月次バッチで実施）
```

---

## 3. データモデル詳細設計

### 3.1 DynamoDBテーブル更新

**テーブル名**: `{environment}-incidents`

**追加属性**:
```python
{
    "image_urls": {
        "Type": "List",
        "Description": "画像URLの配列",
        "MaxItems": 5,
        "ItemType": "String",
        "Example": [
            "https://dev-incident-images.s3.ap-northeast-1.amazonaws.com/images/uuid1.png",
            "https://dev-incident-images.s3.ap-northeast-1.amazonaws.com/images/uuid2.jpg"
        ],
        "Default": []
    }
}
```

### 3.2 画像メタデータ（将来拡張用）

**テーブル名**: `{environment}-incident-images`（オプション）

```python
{
    "image_id": "String (UUID)",  # パーティションキー
    "incident_id": "String (UUID)",  # GSI
    "file_name": "String",
    "content_type": "String",
    "file_size": "Number",
    "s3_key": "String",
    "uploaded_at": "String (ISO8601)",
    "uploaded_by": "String"
}
```

---

## 4. Lambda関数詳細設計

### 4.1 upload-url Lambda関数

**関数名**: `{environment}-incidents-upload-url`

**ランタイム**: Python 3.11

**メモリ**: 128MB

**タイムアウト**: 10秒

**環境変数**:
```python
{
    "BUCKET_NAME": "dev-incident-images-123456789",
    "REGION": "ap-northeast-1",
    "ALLOWED_EXTENSIONS": "jpg,jpeg,png,gif",
    "MAX_FILE_SIZE": "5242880",  # 5MB
    "PRESIGNED_URL_EXPIRATION": "300"  # 5分
}
```

**処理フロー**:
```python
def lambda_handler(event, context):
    # 1. リクエストボディ取得
    body = json.loads(event['body'])
    file_name = body.get('file_name')
    content_type = body.get('content_type')
    
    # 2. バリデーション
    if not validate_file_extension(file_name):
        return error_response(400, 'INVALID_FILE_TYPE', 
            'サポートされていないファイル形式です')
    
    if not validate_content_type(content_type):
        return error_response(400, 'INVALID_CONTENT_TYPE',
            '不正なContent-Typeです')
    
    # 3. ユニークなファイル名生成
    file_extension = get_file_extension(file_name)
    unique_file_name = f"{uuid.uuid4()}.{file_extension}"
    s3_key = f"images/{unique_file_name}"
    
    # 4. 署名付きURL生成
    s3_client = boto3.client('s3')
    upload_url = s3_client.generate_presigned_url(
        'put_object',
        Params={
            'Bucket': os.environ['BUCKET_NAME'],
            'Key': s3_key,
            'ContentType': content_type
        },
        ExpiresIn=int(os.environ['PRESIGNED_URL_EXPIRATION'])
    )
    
    # 5. 画像取得用URL生成
    image_url = f"https://{os.environ['BUCKET_NAME']}.s3.{os.environ['REGION']}.amazonaws.com/{s3_key}"
    
    # 6. レスポンス返却
    return success_response({
        'upload_url': upload_url,
        'image_url': image_url,
        'expires_in': int(os.environ['PRESIGNED_URL_EXPIRATION'])
    })
```

**バリデーション関数**:
```python
def validate_file_extension(file_name):
    allowed = os.environ['ALLOWED_EXTENSIONS'].split(',')
    ext = file_name.split('.')[-1].lower()
    return ext in allowed

def validate_content_type(content_type):
    allowed_types = ['image/jpeg', 'image/png', 'image/gif']
    return content_type in allowed_types

def get_file_extension(file_name):
    return file_name.split('.')[-1].lower()
```

### 4.2 incidents-create/update Lambda関数更新

**追加バリデーション**:
```python
def validate_image_urls(image_urls):
    errors = []
    
    # 最大5件チェック
    if len(image_urls) > 5:
        errors.append('画像は最大5枚まで添付できます')
    
    # URL形式チェック
    bucket_name = os.environ['BUCKET_NAME']
    for url in image_urls:
        if not url.startswith(f"https://{bucket_name}.s3."):
            errors.append(f'不正な画像URLです: {url}')
    
    return errors
```

**create処理更新**:
```python
def create_incident(body):
    # 既存のバリデーション
    errors = validate_incident(body)
    
    # 画像URLバリデーション
    image_urls = body.get('image_urls', [])
    if image_urls:
        image_errors = validate_image_urls(image_urls)
        errors.extend(image_errors)
    
    if errors:
        return error_response(400, 'VALIDATION_ERROR', errors)
    
    # インシデント作成
    item = {
        'incident_id': str(uuid.uuid4()),
        'title': body['title'],
        'assignee': body['assignee'],
        'due_date': body['due_date'],
        'content': body['content'],
        'status': 'open',
        'completed_date': None,
        'image_urls': image_urls,  # 追加
        'created_at': datetime.utcnow().isoformat() + 'Z',
        'updated_at': datetime.utcnow().isoformat() + 'Z',
        'created_by': 'system'
    }
    
    table.put_item(Item=item)
    return success_response(item)
```

**update処理更新**:
```python
def update_incident(incident_id, body):
    # 既存のバリデーション
    errors = validate_incident(body, is_update=True)
    
    # 画像URLバリデーション
    image_urls = body.get('image_urls', [])
    if image_urls:
        image_errors = validate_image_urls(image_urls)
        errors.extend(image_errors)
    
    if errors:
        return error_response(400, 'VALIDATION_ERROR', errors)
    
    # 更新処理
    update_expr = 'SET title=:t, assignee=:a, due_date=:d, content=:c, #s=:st, image_urls=:img, updated_at=:u'
    expr_values = {
        ':t': body['title'],
        ':a': body['assignee'],
        ':d': body['due_date'],
        ':c': body['content'],
        ':st': body.get('status', 'open'),
        ':img': image_urls,  # 追加
        ':u': datetime.utcnow().isoformat() + 'Z'
    }
    
    # ... 残りの処理
```

---

## 5. ログ設計更新

### 5.1 画像アップロード関連ログ

**署名付きURL生成ログ**:
```json
{
  "timestamp": "2024-01-01T10:00:00Z",
  "level": "INFO",
  "event": "presigned_url_generated",
  "file_name": "screenshot.png",
  "content_type": "image/png",
  "s3_key": "images/550e8400-e29b-41d4-a716-446655440000.png",
  "expires_in": 300
}
```

**画像アップロード成功ログ**:
```json
{
  "timestamp": "2024-01-01T10:01:00Z",
  "level": "INFO",
  "event": "image_uploaded",
  "incident_id": "550e8400-e29b-41d4-a716-446655440000",
  "image_url": "https://bucket.s3.amazonaws.com/images/xxx.png",
  "file_size": 1048576
}
```

**画像削除ログ**:
```json
{
  "timestamp": "2024-01-01T10:02:00Z",
  "level": "INFO",
  "event": "image_removed_from_incident",
  "incident_id": "550e8400-e29b-41d4-a716-446655440000",
  "removed_image_url": "https://bucket.s3.amazonaws.com/images/xxx.png",
  "reason": "user_deleted"
}
```

**エラーログ**:
```json
{
  "timestamp": "2024-01-01T10:03:00Z",
  "level": "ERROR",
  "event": "image_upload_failed",
  "error_code": "INVALID_FILE_TYPE",
  "file_name": "document.pdf",
  "content_type": "application/pdf",
  "message": "サポートされていないファイル形式です"
}
```

### 5.2 CloudWatch Logs設定

**ロググループ**:
- `/aws/lambda/{environment}-incidents-upload-url`
- `/aws/lambda/{environment}-incidents` (既存)

**保持期間**: 30日

**メトリクスフィルター**:
```
[timestamp, level=ERROR, event=image_upload_failed, ...]
```

**アラーム設定**:
- 画像アップロードエラー率が5%超過
- 署名付きURL生成エラーが10件/分超過

---

## 6. エラーハンドリング詳細

### 6.1 エラーコード定義

```python
ERROR_CODES = {
    'INVALID_FILE_TYPE': {
        'message': 'サポートされていないファイル形式です。JPEG、PNG、GIFのみアップロード可能です。',
        'status_code': 400
    },
    'INVALID_CONTENT_TYPE': {
        'message': '不正なContent-Typeです。',
        'status_code': 400
    },
    'FILE_TOO_LARGE': {
        'message': 'ファイルサイズが大きすぎます。5MB以下のファイルをアップロードしてください。',
        'status_code': 400
    },
    'TOO_MANY_FILES': {
        'message': '画像は最大5枚まで添付できます。',
        'status_code': 400
    },
    'INVALID_IMAGE_URL': {
        'message': '不正な画像URLです。',
        'status_code': 400
    },
    'UPLOAD_FAILED': {
        'message': '画像のアップロードに失敗しました。',
        'status_code': 500
    },
    'S3_ACCESS_DENIED': {
        'message': 'S3へのアクセスが拒否されました。',
        'status_code': 500
    }
}
```

### 6.2 エラーハンドリングフロー

```python
def lambda_handler(event, context):
    try:
        # メイン処理
        return process_request(event)
        
    except ClientError as e:
        error_code = e.response['Error']['Code']
        
        if error_code == 'AccessDenied':
            log_error('S3 access denied', error=str(e))
            return error_response(500, 'S3_ACCESS_DENIED', 
                ERROR_CODES['S3_ACCESS_DENIED']['message'])
        
        log_error('AWS service error', error=str(e))
        return error_response(500, 'INTERNAL_ERROR', 
            'サーバーエラーが発生しました')
    
    except json.JSONDecodeError:
        log_error('Invalid JSON')
        return error_response(400, 'VALIDATION_ERROR', 
            '不正なJSONフォーマットです')
    
    except Exception as e:
        log_error('Unexpected error', error=str(e), traceback=traceback.format_exc())
        return error_response(500, 'INTERNAL_ERROR', 
            'サーバーエラーが発生しました')
```

---

## 7. セキュリティ詳細設計

### 7.1 署名付きURL生成時のセキュリティ

**制約事項**:
- 有効期限: 5分（300秒）
- アクション: PutObject のみ
- Content-Type固定
- ファイルサイズ制限（S3バケットポリシーで設定）

**署名付きURL生成コード**:
```python
def generate_presigned_url(s3_key, content_type):
    s3_client = boto3.client('s3')
    
    url = s3_client.generate_presigned_url(
        'put_object',
        Params={
            'Bucket': os.environ['BUCKET_NAME'],
            'Key': s3_key,
            'ContentType': content_type,
            'ContentLength': int(os.environ['MAX_FILE_SIZE'])
        },
        ExpiresIn=300,
        HttpMethod='PUT'
    )
    
    return url
```

### 7.2 ファイル名のサニタイズ

```python
def sanitize_filename(filename):
    # 危険な文字を除去
    safe_chars = string.ascii_letters + string.digits + '.-_'
    sanitized = ''.join(c for c in filename if c in safe_chars)
    
    # 拡張子のみ使用（元のファイル名は使わない）
    extension = sanitized.split('.')[-1].lower()
    
    # UUIDで新しいファイル名生成
    return f"{uuid.uuid4()}.{extension}"
```

### 7.3 画像URL検証

```python
def validate_image_url(url):
    # 自分のS3バケットのURLのみ許可
    bucket_name = os.environ['BUCKET_NAME']
    region = os.environ['REGION']
    
    allowed_patterns = [
        f"https://{bucket_name}.s3.{region}.amazonaws.com/images/",
        f"https://{bucket_name}.s3.amazonaws.com/images/"
    ]
    
    return any(url.startswith(pattern) for pattern in allowed_patterns)
```

---

## 8. パフォーマンス設計

### 8.1 画像サイズ最適化

**フロントエンド側**:
- アップロード前にクライアント側でリサイズ（オプション）
- プログレスバー表示

**バックエンド側**:
- Lambda関数のメモリ: 128MB（署名付きURL生成のみなので軽量）
- 同時実行数制限: 10（コスト管理）

### 8.2 画像表示最適化

**遅延読み込み**:
```jsx
<img 
  src={imageUrl} 
  loading="lazy" 
  alt="incident image"
/>
```

**サムネイル生成（将来拡張）**:
- S3イベント → Lambda → サムネイル生成 → S3保存

---

## 9. テスト設計

### 9.1 単体テスト

**upload-url Lambda関数**:
```python
def test_generate_presigned_url_success():
    event = {
        'body': json.dumps({
            'file_name': 'test.png',
            'content_type': 'image/png'
        })
    }
    response = lambda_handler(event, None)
    assert response['statusCode'] == 200
    data = json.loads(response['body'])['data']
    assert 'upload_url' in data
    assert 'image_url' in data
    assert data['expires_in'] == 300

def test_invalid_file_type():
    event = {
        'body': json.dumps({
            'file_name': 'test.pdf',
            'content_type': 'application/pdf'
        })
    }
    response = lambda_handler(event, None)
    assert response['statusCode'] == 400
    assert 'INVALID_FILE_TYPE' in response['body']
```

### 9.2 結合テスト

**テストシナリオ**:
1. 署名付きURL取得 → S3アップロード → インシデント登録
2. 複数画像アップロード（5枚）
3. 画像付きインシデント更新
4. 画像削除（URL配列から削除）
5. 不正なファイル形式でエラー
6. ファイルサイズ超過でエラー

---

## 10. 運用設計

### 10.1 孤立画像クリーンアップバッチ

**Lambda関数**: `{environment}-cleanup-orphaned-images`

**実行頻度**: 月次（EventBridge）

**処理フロー**:
```python
def cleanup_orphaned_images():
    # 1. S3から全画像URL取得
    s3_images = list_all_images_from_s3()
    
    # 2. DynamoDBから全インシデントのimage_urls取得
    used_images = get_all_image_urls_from_dynamodb()
    
    # 3. 差分を孤立画像として削除
    orphaned = set(s3_images) - set(used_images)
    
    for image_url in orphaned:
        s3_key = extract_s3_key(image_url)
        delete_from_s3(s3_key)
        log_info('Orphaned image deleted', s3_key=s3_key)
```

### 10.2 監視メトリクス

**CloudWatchメトリクス**:
- S3バケットサイズ（日次）
- 画像アップロード数（時間別）
- 署名付きURL生成数（時間別）
- エラー率（5分間隔）

**ダッシュボード**:
- 画像アップロード成功率
- 平均ファイルサイズ
- ストレージ使用量推移

---

## 11. マイグレーション計画

### 11.1 既存データ対応

**DynamoDB**:
- 既存レコードにimage_urlsフィールドは自動的に空配列として扱われる
- マイグレーションスクリプト不要

### 11.2 デプロイ順序

1. S3バケット作成（Terraform）
2. Lambda関数（upload-url）デプロイ
3. 既存Lambda関数（create/update）更新
4. API Gateway更新
5. フロントエンドデプロイ
6. 動作確認

---

## 12. ロールバック計画

### 12.1 ロールバック手順

**問題発生時**:
1. フロントエンドを旧バージョンにロールバック
2. Lambda関数を旧バージョンにロールバック
3. API Gatewayのデプロイメントを前のステージに戻す

**データ整合性**:
- 新規追加されたimage_urlsフィールドは空配列として扱われるため影響なし
- S3バケットは削除せず保持

---

## 13. コスト詳細試算

### 13.1 月間コスト内訳

**前提条件**:
- 月間新規インシデント: 100件
- 1インシデントあたり平均画像数: 2枚
- 1画像あたり平均サイズ: 2MB
- 月間画像閲覧数: 1,000回

**S3ストレージ**:
- 月間増加: 100件 × 2枚 × 2MB = 400MB
- 年間累積: 4.8GB
- コスト: 4.8GB × $0.025/GB = $0.12/月

**S3リクエスト**:
- PUT: 200回 × $0.0047/1,000 = $0.001
- GET: 1,000回 × $0.00037/1,000 = $0.0004

**データ転送**:
- 1,000回 × 2MB = 2GB
- コスト: 2GB × $0.114/GB = $0.23/月

**Lambda実行**:
- 署名付きURL生成: 200回 × 128MB × 100ms = ほぼ無料

**合計**: 約$0.36/月（約50円/月）

---

## 14. 将来拡張設計

### 14.1 画像編集機能

**候補ライブラリ**:
- Pillow（Python）
- Sharp（Node.js）

**機能**:
- トリミング
- リサイズ
- 注釈追加

### 14.2 サムネイル自動生成

**アーキテクチャ**:
```
S3 (画像アップロード)
  → S3イベント通知
  → Lambda (サムネイル生成)
  → S3 (thumbnails/)
```

### 14.3 画像OCR

**サービス**: Amazon Textract

**用途**: 画像内のテキスト抽出・検索
