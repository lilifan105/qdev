# ログ設計・エラー通知方式

## 1. ログ出力設計

### 1.1 ログ出力先
- CloudWatch Logs
- ロググループ: `/aws/lambda/{function-name}`
- 保持期間: 30日

### 1.2 ログレベル
| レベル | 用途 |
|--------|------|
| INFO | 正常処理、API呼び出し |
| WARN | 警告、リトライ |
| ERROR | エラー、例外 |

### 1.3 ログフォーマット
```json
{
  "timestamp": "2024-01-01T10:00:00Z",
  "level": "INFO",
  "function": "incidents-create",
  "request_id": "xxx-xxx-xxx",
  "user_id": "user123",
  "message": "Incident created",
  "incident_id": "550e8400-xxx",
  "duration_ms": 150
}
```

---

## 2. ログ出力内容

### 2.1 API呼び出し開始
```python
log_info('API request started', 
    method='POST',
    path='/incidents',
    user_id=user_id
)
```

### 2.2 API呼び出し成功
```python
log_info('API request completed',
    method='POST',
    path='/incidents',
    status_code=201,
    duration_ms=duration
)
```

### 2.3 エラー発生
```python
log_error('API request failed',
    method='POST',
    path='/incidents',
    error_code='VALIDATION_ERROR',
    error_message=str(e)
)
```

### 2.4 DynamoDB操作
```python
log_info('DynamoDB operation',
    operation='PutItem',
    table='incidents',
    incident_id=incident_id
)
```

---

## 3. エラー通知設計

### 3.1 通知フロー
```
Lambda Error
    ↓
CloudWatch Logs
    ↓
CloudWatch Alarms
    ↓
SNS Topic
    ↓
Email (管理者)
```

### 3.2 アラーム設定

**Lambda エラー率アラーム**
```
メトリクス: Errors
閾値: 5% (5分間)
アクション: SNS通知
```

**Lambda 実行時間アラーム**
```
メトリクス: Duration
閾値: 10秒
アクション: SNS通知
```

**API Gateway 5xxエラーアラーム**
```
メトリクス: 5XXError
閾値: 10件 (5分間)
アクション: SNS通知
```

**DynamoDB スロットリングアラーム**
```
メトリクス: UserErrors
閾値: 0より大きい
アクション: SNS通知
```

---

## 4. SNS設定

### 4.1 トピック
```
トピック名: incident-app-alerts
プロトコル: Email
エンドポイント: admin@example.com
```

### 4.2 通知メッセージ例
```
件名: [ALERT] Lambda Error Rate Exceeded

アラーム: incidents-create-error-rate
状態: ALARM
理由: エラー率が5%を超えました

詳細:
- 関数: incidents-create
- エラー数: 15
- 期間: 2024-01-01 10:00-10:05
- リージョン: ap-northeast-1

CloudWatch Logs:
https://console.aws.amazon.com/cloudwatch/...
```

---

## 5. メトリクス収集

### 5.1 カスタムメトリクス
```python
import boto3

cloudwatch = boto3.client('cloudwatch')

cloudwatch.put_metric_data(
    Namespace='IncidentApp',
    MetricData=[
        {
            'MetricName': 'IncidentCreated',
            'Value': 1,
            'Unit': 'Count',
            'Timestamp': datetime.utcnow()
        }
    ]
)
```

### 5.2 収集メトリクス
- インシデント登録数
- インシデント更新数
- インシデント削除数
- API応答時間
- エラー発生数

---

## 6. ログ分析

### 6.1 CloudWatch Insights クエリ例

**エラー集計**
```
fields @timestamp, level, message, error_code
| filter level = "ERROR"
| stats count() by error_code
```

**API応答時間分析**
```
fields @timestamp, function, duration_ms
| stats avg(duration_ms), max(duration_ms) by function
```

**ユーザー別アクセス数**
```
fields @timestamp, user_id
| stats count() by user_id
```

---

## 7. 段階別ログ追加

### 7.1 第一段階
- Lambda実行ログ
- API Gateway アクセスログ
- DynamoDB操作ログ

### 7.2 第二段階
- S3アップロードログ
- 画像処理ログ

**署名付きURL生成ログ**:
```json
{
  "timestamp": "2024-01-01T10:00:00Z",
  "level": "INFO",
  "event": "presigned_url_generated",
  "file_name": "screenshot.png",
  "content_type": "image/png",
  "s3_key": "images/550e8400.png",
  "expires_in": 300
}
```

**画像アップロードエラーログ**:
```json
{
  "timestamp": "2024-01-01T10:00:00Z",
  "level": "ERROR",
  "event": "image_upload_failed",
  "error_code": "INVALID_FILE_TYPE",
  "file_name": "document.pdf",
  "message": "サポートされていないファイル形式です"
}
```

**画像削除ログ**:
```json
{
  "timestamp": "2024-01-01T10:00:00Z",
  "level": "INFO",
  "event": "image_removed",
  "incident_id": "550e8400",
  "image_url": "https://bucket.s3.amazonaws.com/images/xxx.png"
}
```

### 7.3 第三段階
- Cognito認証ログ
- トークン検証ログ

### 7.4 第五段階
- バッチ実行ログ
- メール送信ログ
- 検索クエリログ

---

## 8. ログ運用

### 8.1 定期確認
- 毎日: エラーログ確認
- 毎週: メトリクス分析
- 毎月: ログ容量確認

### 8.2 ログ保持ポリシー
- CloudWatch Logs: 30日
- S3アーカイブ: 1年（オプション）

### 8.3 コスト管理
- ログ容量: 月1GB想定
- コスト: 約$0.50/月
