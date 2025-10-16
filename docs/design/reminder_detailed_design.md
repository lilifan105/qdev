# リマインドメール機能 詳細設計書

## 1. Lambda関数詳細設計

### 1.1 リマインダーLambda実装
```python
# lambda/reminder/lambda_function.py
import boto3
from datetime import datetime, timedelta
from typing import List, Dict

dynamodb = boto3.resource('dynamodb')
ses_client = boto3.client('ses')

TABLE_NAME = os.environ['TABLE_NAME']
HISTORY_TABLE_NAME = os.environ['HISTORY_TABLE_NAME']
FROM_EMAIL = os.environ['FROM_EMAIL']
FRONTEND_URL = os.environ['FRONTEND_URL']

table = dynamodb.Table(TABLE_NAME)
history_table = dynamodb.Table(HISTORY_TABLE_NAME)

def lambda_handler(event, context):
    today = datetime.now().date()
    
    # リマインド対象を抽出
    targets = []
    targets.extend(get_targets_3days_before(today))
    targets.extend(get_targets_due_today(today))
    targets.extend(get_targets_overdue(today))
    
    # メール送信
    sent_count = 0
    for target in targets:
        if should_send_reminder(target):
            send_reminder_email(target)
            save_reminder_history(target)
            sent_count += 1
    
    return {
        'statusCode': 200,
        'body': f'Sent {sent_count} reminder emails'
    }

def get_targets_3days_before(today: date) -> List[Dict]:
    """期日3日前の対象を取得"""
    target_date = (today + timedelta(days=3)).isoformat()
    
    response = table.scan(
        FilterExpression='due_date = :date AND #status = :status',
        ExpressionAttributeNames={'#status': 'status'},
        ExpressionAttributeValues={
            ':date': target_date,
            ':status': 'open'
        }
    )
    
    return [{'incident': item, 'type': '3days_before'} for item in response['Items']]

def get_targets_due_today(today: date) -> List[Dict]:
    """期日当日の対象を取得"""
    response = table.scan(
        FilterExpression='due_date = :date AND #status = :status',
        ExpressionAttributeNames={'#status': 'status'},
        ExpressionAttributeValues={
            ':date': today.isoformat(),
            ':status': 'open'
        }
    )
    
    return [{'incident': item, 'type': 'due_date'} for item in response['Items']]

def get_targets_overdue(today: date) -> List[Dict]:
    """期日超過の対象を取得"""
    response = table.scan(
        FilterExpression='due_date < :date AND #status = :status',
        ExpressionAttributeNames={'#status': 'status'},
        ExpressionAttributeValues={
            ':date': today.isoformat(),
            ':status': 'open'
        }
    )
    
    return [{'incident': item, 'type': 'overdue'} for item in response['Items']]

def should_send_reminder(target: Dict) -> bool:
    """24時間以内に送信済みかチェック"""
    incident_id = target['incident']['incident_id']
    cutoff_time = (datetime.now() - timedelta(hours=24)).isoformat()
    
    response = history_table.query(
        KeyConditionExpression='incident_id = :id AND sent_at > :time',
        ExpressionAttributeValues={
            ':id': incident_id,
            ':time': cutoff_time
        }
    )
    
    return response['Count'] == 0

def send_reminder_email(target: Dict):
    """リマインドメール送信"""
    incident = target['incident']
    reminder_type = target['type']
    
    # 件名
    subject_prefix = {
        '3days_before': '【期日3日前】',
        'due_date': '【期日当日】',
        'overdue': '【期日超過】'
    }
    subject = f"{subject_prefix[reminder_type]}インシデント: {incident['title']}"
    
    # 本文
    body = f"""
{incident['assignee']} 様

インシデント管理システムからのお知らせです。

以下のインシデントの期日が近づいています。

━━━━━━━━━━━━━━━━━━━━━━
インシデントID: {incident['incident_id']}
タイトル: {incident['title']}
期日: {incident['due_date']}
ステータス: {incident['status']}
━━━━━━━━━━━━━━━━━━━━━━

詳細はこちら:
{FRONTEND_URL}/incidents/{incident['incident_id']}

※このメールは自動送信されています。
"""
    
    # メール送信（開発環境では検証済みアドレスのみ）
    try:
        ses_client.send_email(
            Source=FROM_EMAIL,
            Destination={'ToAddresses': [incident.get('created_by_email', FROM_EMAIL)]},
            Message={
                'Subject': {'Data': subject, 'Charset': 'UTF-8'},
                'Body': {'Text': {'Data': body, 'Charset': 'UTF-8'}}
            }
        )
    except Exception as e:
        print(f"Failed to send email: {e}")
        raise

def save_reminder_history(target: Dict):
    """送信履歴を保存"""
    incident = target['incident']
    
    history_table.put_item(Item={
        'incident_id': incident['incident_id'],
        'sent_at': datetime.now().isoformat(),
        'reminder_type': target['type'],
        'recipient_email': incident.get('created_by_email', ''),
        'status': 'success'
    })
```

---

## 2. Terraform設定

### 2.1 送信履歴テーブル
```hcl
# terraform/modules/dynamodb/reminder_history.tf
resource "aws_dynamodb_table" "reminder_history" {
  name           = "${var.environment}-reminder-history"
  billing_mode   = "PAY_PER_REQUEST"
  hash_key       = "incident_id"
  range_key      = "sent_at"

  attribute {
    name = "incident_id"
    type = "S"
  }

  attribute {
    name = "sent_at"
    type = "S"
  }

  ttl {
    attribute_name = "ttl"
    enabled        = true
  }

  tags = {
    Environment = var.environment
    Name        = "${var.environment}-reminder-history"
  }
}
```

### 2.2 EventBridge設定
```hcl
# terraform/modules/eventbridge/reminder.tf
resource "aws_cloudwatch_event_rule" "reminder" {
  name                = "${var.environment}-incident-reminder"
  description         = "Daily reminder for incidents"
  schedule_expression = "cron(0 0 * * ? *)"
}

resource "aws_cloudwatch_event_target" "reminder" {
  rule      = aws_cloudwatch_event_rule.reminder.name
  target_id = "ReminderLambda"
  arn       = var.reminder_lambda_arn
}

resource "aws_lambda_permission" "allow_eventbridge" {
  statement_id  = "AllowExecutionFromEventBridge"
  action        = "lambda:InvokeFunction"
  function_name = var.reminder_lambda_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.reminder.arn
}
```

### 2.3 SES設定
```hcl
# terraform/modules/ses/main.tf
resource "aws_ses_email_identity" "noreply" {
  email = var.from_email
}

resource "aws_iam_role_policy" "lambda_ses" {
  name = "${var.environment}-lambda-ses-policy"
  role = var.lambda_role_id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "ses:SendEmail",
          "ses:SendRawEmail"
        ]
        Resource = "*"
      }
    ]
  })
}
```

---

## 3. 監視設定

### 3.1 CloudWatch Alarm
```hcl
resource "aws_cloudwatch_metric_alarm" "reminder_errors" {
  alarm_name          = "${var.environment}-reminder-errors"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "1"
  metric_name         = "Errors"
  namespace           = "AWS/Lambda"
  period              = "300"
  statistic           = "Sum"
  threshold           = "1"
  alarm_description   = "Reminder Lambda errors"
  alarm_actions       = [var.sns_topic_arn]

  dimensions = {
    FunctionName = "${var.environment}-incident-reminder"
  }
}
```

---

## 4. テスト設計

### 4.1 単体テスト
```python
# lambda/tests/test_reminder.py
def test_get_targets_3days_before():
    today = date(2024, 1, 1)
    targets = get_targets_3days_before(today)
    assert all(t['incident']['due_date'] == '2024-01-04' for t in targets)

def test_should_send_reminder_no_history():
    target = {'incident': {'incident_id': 'test-id'}}
    assert should_send_reminder(target) == True

def test_should_send_reminder_recent_history():
    # 24時間以内に送信済み
    target = {'incident': {'incident_id': 'test-id'}}
    assert should_send_reminder(target) == False
```

---

## 5. 運用手順

### 5.1 SESサンドボックス解除
```bash
# 本番環境でのメール送信には申請が必要
# AWS Console > SES > Account dashboard > Request production access
```

### 5.2 手動実行
```bash
aws lambda invoke \
  --function-name dev-incident-reminder \
  --payload '{}' \
  response.json
```
