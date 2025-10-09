import json
import os
import sys
import boto3
import uuid
from datetime import datetime

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'common'))  # noqa: E402
from response import success_response, error_response  # noqa: E402
from validator import validate_incident  # noqa: E402
from logger import log_info, log_error  # noqa: E402

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table(os.environ.get('TABLE_NAME', 'incidents'))

def lambda_handler(event, context):
    """インシデント登録"""
    try:
        log_info('API request started', method='POST', path='/incidents')
        
        # リクエストボディ取得
        body = json.loads(event['body'])
        
        # バリデーション
        errors = validate_incident(body)
        if errors:
            log_info('Validation error', errors=errors)
            return error_response(400, 'VALIDATION_ERROR', 'バリデーションエラー')
        
        # インシデントデータ作成
        incident_id = str(uuid.uuid4())
        now = datetime.utcnow().isoformat() + 'Z'
        
        item = {
            'incident_id': incident_id,
            'title': body['title'],
            'assignee': body['assignee'],
            'due_date': body['due_date'],
            'content': body['content'],
            'status': 'open',
            'completed_date': None,
            'image_urls': body.get('image_urls', []),
            'created_at': now,
            'updated_at': now,
            'created_by': 'system'  # 第三段階で認証情報から取得
        }
        
        # DynamoDB PutItem
        table.put_item(Item=item)
        
        log_info('Incident created', incident_id=incident_id)
        return success_response(item)
        
    except json.JSONDecodeError:
        log_error('Invalid JSON')
        return error_response(400, 'VALIDATION_ERROR', '不正なJSONフォーマットです')
    except Exception as e:
        log_error('API request failed', error=str(e))
        return error_response(500, 'INTERNAL_ERROR', 'サーバーエラーが発生しました')
