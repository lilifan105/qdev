# バックエンド詳細設計

## 1. Lambda関数構成

### 1.1 関数一覧
| 関数名 | 説明 | トリガー |
|--------|------|---------|
| incidents-list | 一覧取得 | API Gateway |
| incidents-get | 詳細取得 | API Gateway |
| incidents-create | 登録 | API Gateway |
| incidents-update | 更新 | API Gateway |
| incidents-delete | 削除 | API Gateway |
| incidents-upload-url | 画像アップロード用署名付きURL生成 | API Gateway |

### 1.2 共通設定
- Runtime: Python 3.11
- Memory: 128MB
- Timeout: 30秒
- Environment: dev/prod

---

## 2. Lambda関数詳細

### 2.1 incidents-list
```python
# handler: lambda_function.lambda_handler
# Method: GET /incidents

def lambda_handler(event, context):
    # クエリパラメータ取得
    page = event.get('queryStringParameters', {}).get('page', 1)
    limit = event.get('queryStringParameters', {}).get('limit', 20)
    
    # DynamoDB Scan
    # ページネーション処理
    # レスポンス返却
```

**入力**: page, limit  
**出力**: incidents[], pagination  
**エラー**: 500

### 2.2 incidents-get
```python
# handler: lambda_function.lambda_handler
# Method: GET /incidents/{id}

def lambda_handler(event, context):
    # パスパラメータ取得
    incident_id = event['pathParameters']['id']
    
    # DynamoDB GetItem
    # レスポンス返却
```

**入力**: incident_id  
**出力**: incident  
**エラー**: 404, 500

### 2.3 incidents-create
```python
# handler: lambda_function.lambda_handler
# Method: POST /incidents

def lambda_handler(event, context):
    # リクエストボディ取得
    body = json.loads(event['body'])
    
    # バリデーション
    # UUID生成
    # タイムスタンプ生成
    # DynamoDB PutItem
    # レスポンス返却
```

**入力**: title, assignee, due_date, content  
**出力**: incident  
**エラー**: 400, 500

### 2.4 incidents-update
```python
# handler: lambda_function.lambda_handler
# Method: PUT /incidents/{id}

def lambda_handler(event, context):
    # パスパラメータ取得
    incident_id = event['pathParameters']['id']
    body = json.loads(event['body'])
    
    # バリデーション
    # DynamoDB UpdateItem
    # レスポンス返却
```

**入力**: incident_id, title, assignee, due_date, content, status, completed_date  
**出力**: incident  
**エラー**: 400, 404, 500

### 2.5 incidents-delete
```python
# handler: lambda_function.lambda_handler
# Method: DELETE /incidents/{id}

def lambda_handler(event, context):
    # パスパラメータ取得
    incident_id = event['pathParameters']['id']
    
    # DynamoDB DeleteItem
    # レスポンス返却
```

**入力**: incident_id  
**出力**: success message  
**エラー**: 404, 500

### 2.6 incidents-upload-url
```python
# handler: lambda_function.lambda_handler
# Method: POST /incidents/upload-url

def lambda_handler(event, context):
    # リクエストボディ取得
    body = json.loads(event['body'])
    file_name = body['file_name']
    content_type = body['content_type']
    
    # ファイル形式バリデーション
    # S3署名付きURL生成（PUT用）
    # CloudFront URL生成（GET用）
    # レスポンス返却
```

**入力**: file_name, content_type  
**出力**: upload_url, image_url, expires_in  
**エラー**: 400, 500

---

## 3. 共通モジュール

### 3.1 レスポンスビルダー
```python
def build_response(status_code, body):
    return {
        'statusCode': status_code,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
        },
        'body': json.dumps(body, ensure_ascii=False)
    }
```

### 3.2 バリデーター
```python
def validate_incident(data):
    errors = []
    
    if not data.get('title') or len(data['title']) > 100:
        errors.append('title: 1-100文字で入力してください')
    
    if not data.get('assignee'):
        errors.append('assignee: 必須です')
    
    if not data.get('due_date'):
        errors.append('due_date: 必須です')
    
    if not data.get('content') or len(data['content']) > 5000:
        errors.append('content: 1-5000文字で入力してください')
    
    return errors
```

### 3.3 ロガー
```python
import logging

logger = logging.getLogger()
logger.setLevel(logging.INFO)

def log_info(message, **kwargs):
    logger.info(json.dumps({
        'level': 'INFO',
        'message': message,
        **kwargs
    }))

def log_error(message, **kwargs):
    logger.error(json.dumps({
        'level': 'ERROR',
        'message': message,
        **kwargs
    }))
```

---

## 4. エラーハンドリング

### 4.1 エラーレスポンス形式
```python
{
    'status': 'error',
    'error': {
        'code': 'ERROR_CODE',
        'message': 'エラーメッセージ'
    }
}
```

### 4.2 エラーコード
```python
ERROR_CODES = {
    'VALIDATION_ERROR': 'バリデーションエラー',
    'INCIDENT_NOT_FOUND': 'インシデントが見つかりません',
    'INTERNAL_ERROR': 'サーバーエラーが発生しました'
}
```

### 4.3 例外処理
```python
try:
    # 処理
    pass
except ClientError as e:
    log_error('DynamoDB error', error=str(e))
    return build_response(500, {
        'status': 'error',
        'error': {
            'code': 'INTERNAL_ERROR',
            'message': ERROR_CODES['INTERNAL_ERROR']
        }
    })
except Exception as e:
    log_error('Unexpected error', error=str(e))
    return build_response(500, {
        'status': 'error',
        'error': {
            'code': 'INTERNAL_ERROR',
            'message': ERROR_CODES['INTERNAL_ERROR']
        }
    })
```

---

## 5. DynamoDB操作

### 5.1 クライアント初期化
```python
import boto3

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table(os.environ['TABLE_NAME'])
```

### 5.2 操作例

**Scan（一覧取得）**
```python
response = table.scan(
    Limit=limit
)
items = response.get('Items', [])
```

**GetItem（詳細取得）**
```python
response = table.get_item(
    Key={'incident_id': incident_id}
)
item = response.get('Item')
```

**PutItem（登録）**
```python
table.put_item(
    Item={
        'incident_id': str(uuid.uuid4()),
        'title': data['title'],
        'assignee': data['assignee'],
        'due_date': data['due_date'],
        'content': data['content'],
        'status': 'open',
        'created_at': datetime.utcnow().isoformat(),
        'updated_at': datetime.utcnow().isoformat()
    }
)
```

**UpdateItem（更新）**
```python
table.update_item(
    Key={'incident_id': incident_id},
    UpdateExpression='SET title=:t, assignee=:a, updated_at=:u',
    ExpressionAttributeValues={
        ':t': data['title'],
        ':a': data['assignee'],
        ':u': datetime.utcnow().isoformat()
    }
)
```

**DeleteItem（削除）**
```python
table.delete_item(
    Key={'incident_id': incident_id}
)
```

---

## 6. ディレクトリ構造

```
lambda/
├── incidents-list/
│   ├── lambda_function.py
│   └── requirements.txt
├── incidents-get/
│   ├── lambda_function.py
│   └── requirements.txt
├── incidents-create/
│   ├── lambda_function.py
│   └── requirements.txt
├── incidents-update/
│   ├── lambda_function.py
│   └── requirements.txt
├── incidents-delete/
│   ├── lambda_function.py
│   └── requirements.txt
└── common/
    ├── response.py
    ├── validator.py
    └── logger.py
```

---

## 7. 環境変数

```
TABLE_NAME: incidents
REGION: ap-northeast-1
LOG_LEVEL: INFO
```

---

## 8. IAMロール

### 8.1 必要な権限
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "dynamodb:GetItem",
        "dynamodb:PutItem",
        "dynamodb:UpdateItem",
        "dynamodb:DeleteItem",
        "dynamodb:Scan"
      ],
      "Resource": "arn:aws:dynamodb:*:*:table/incidents"
    },
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject"
      ],
      "Resource": "arn:aws:s3:::incident-images-bucket/*"
    },
    {
      "Effect": "Allow",
      "Action": [
        "logs:CreateLogGroup",
        "logs:CreateLogStream",
        "logs:PutLogEvents"
      ],
      "Resource": "arn:aws:logs:*:*:*"
    }
  ]
}
```

---

## 9. テスト戦略

### 9.1 単体テスト
- pytest使用
- モック: boto3
- カバレッジ: 80%以上

### 9.2 テストケース例
```python
def test_create_incident_success():
    # 正常系
    pass

def test_create_incident_validation_error():
    # バリデーションエラー
    pass

def test_get_incident_not_found():
    # 404エラー
    pass
```
