import os
import boto3
from datetime import datetime, timedelta

dynamodb = boto3.resource('dynamodb')
ses_client = boto3.client('ses')

TABLE_NAME = os.environ.get('TABLE_NAME', 'incidents')
HISTORY_TABLE_NAME = os.environ.get('HISTORY_TABLE_NAME', 'reminder-history')
FROM_EMAIL = os.environ.get('FROM_EMAIL', 'noreply@example.com')
FRONTEND_URL = os.environ.get('FRONTEND_URL', 'http://localhost:3000')

table = dynamodb.Table(TABLE_NAME)
history_table = dynamodb.Table(HISTORY_TABLE_NAME)

def lambda_handler(event, context):
    today = datetime.now().date()
    
    targets = []
    targets.extend(get_targets_3days_before(today))
    targets.extend(get_targets_due_today(today))
    targets.extend(get_targets_overdue(today))
    
    sent_count = 0
    for target in targets:
        if should_send_reminder(target):
            try:
                send_reminder_email(target)
                save_reminder_history(target, 'success')
                sent_count += 1
            except Exception as e:
                print(f"Failed to send reminder: {e}")
                save_reminder_history(target, 'failed')
    
    return {'statusCode': 200, 'body': f'Sent {sent_count} reminder emails'}

def get_targets_3days_before(today):
    target_date = (today + timedelta(days=3)).isoformat()
    response = table.scan(
        FilterExpression='due_date = :date AND #status = :status',
        ExpressionAttributeNames={'#status': 'status'},
        ExpressionAttributeValues={':date': target_date, ':status': 'open'}
    )
    return [{'incident': item, 'type': '3days_before'} for item in response.get('Items', [])]

def get_targets_due_today(today):
    response = table.scan(
        FilterExpression='due_date = :date AND #status = :status',
        ExpressionAttributeNames={'#status': 'status'},
        ExpressionAttributeValues={':date': today.isoformat(), ':status': 'open'}
    )
    return [{'incident': item, 'type': 'due_date'} for item in response.get('Items', [])]

def get_targets_overdue(today):
    response = table.scan(
        FilterExpression='due_date < :date AND #status = :status',
        ExpressionAttributeNames={'#status': 'status'},
        ExpressionAttributeValues={':date': today.isoformat(), ':status': 'open'}
    )
    return [{'incident': item, 'type': 'overdue'} for item in response.get('Items', [])]

def should_send_reminder(target):
    incident_id = target['incident']['incident_id']
    cutoff_time = (datetime.now() - timedelta(hours=24)).isoformat()
    
    try:
        response = history_table.query(
            KeyConditionExpression='incident_id = :id AND sent_at > :time',
            ExpressionAttributeValues={':id': incident_id, ':time': cutoff_time}
        )
        return response['Count'] == 0
    except:
        return True

def send_reminder_email(target):
    incident = target['incident']
    reminder_type = target['type']
    
    subject_prefix = {'3days_before': '【期日3日前】', 'due_date': '【期日当日】', 'overdue': '【期日超過】'}
    subject = f"{subject_prefix[reminder_type]}インシデント: {incident['title']}"
    
    body = f"""
{incident.get('assignee', '担当者')} 様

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
    
    ses_client.send_email(
        Source=FROM_EMAIL,
        Destination={'ToAddresses': [incident.get('created_by_email', FROM_EMAIL)]},
        Message={
            'Subject': {'Data': subject, 'Charset': 'UTF-8'},
            'Body': {'Text': {'Data': body, 'Charset': 'UTF-8'}}
        }
    )

def save_reminder_history(target, status):
    incident = target['incident']
    now = datetime.now()
    
    history_table.put_item(Item={
        'incident_id': incident['incident_id'],
        'sent_at': now.isoformat(),
        'reminder_type': target['type'],
        'recipient_email': incident.get('created_by_email', ''),
        'status': status,
        'ttl': int((now + timedelta(days=90)).timestamp())
    })
