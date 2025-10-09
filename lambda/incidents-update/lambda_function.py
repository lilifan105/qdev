import json
import os
import sys
import boto3
from datetime import datetime

sys.path.append(os.path.join(os.path.dirname(__file__), '..', 'common'))
from response import success_response, error_response
from validator import validate_incident
from logger import log_info, log_error

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table(os.environ.get('TABLE_NAME', 'incidents'))

def lambda_handler(event, context):
    """インシデント更新"""
    try:
        # パスパラメータ取得
        incident_id = event['pathParameters']['id']
        log_info('API request started', method='PUT', path=f'/incidents/{incident_id}')
        
        # リクエストボディ取得
        body = json.loads(event['body'])
        
        # バリデーション
        errors = validate_incident(body, is_update=True)
        if errors:
            log_info('Validation error', errors=errors)
            return error_response(400, 'VALIDATION_ERROR', 'バリデーションエラー')
        
        # 既存データ確認
        response = table.get_item(Key={'incident_id': incident_id})
        if 'Item' not in response:
            return error_response(404, 'INCIDENT_NOT_FOUND', '指定されたインシデントが見つかりません')
        
        # 更新データ作成
        now = datetime.utcnow().isoformat() + 'Z'
        update_expr = 'SET title=:t, assignee=:a, due_date=:d, content=:c, #s=:st, updated_at=:u'
        expr_values = {
            ':t': body['title'],
            ':a': body['assignee'],
            ':d': body['due_date'],
            ':c': body['content'],
            ':st': body.get('status', 'open'),
            ':u': now
        }
        expr_names = {'#s': 'status'}
        
        # 完了日
        if body.get('completed_date'):
            update_expr += ', completed_date=:cd'
            expr_values[':cd'] = body['completed_date']
        
        # DynamoDB UpdateItem
        response = table.update_item(
            Key={'incident_id': incident_id},
            UpdateExpression=update_expr,
            ExpressionAttributeValues=expr_values,
            ExpressionAttributeNames=expr_names,
            ReturnValues='ALL_NEW'
        )
        
        log_info('Incident updated', incident_id=incident_id)
        return success_response(response['Attributes'])
        
    except KeyError:
        log_error('Missing path parameter')
        return error_response(400, 'VALIDATION_ERROR', 'インシデントIDが指定されていません')
    except json.JSONDecodeError:
        log_error('Invalid JSON')
        return error_response(400, 'VALIDATION_ERROR', '不正なJSONフォーマットです')
    except Exception as e:
        log_error('API request failed', error=str(e))
        return error_response(500, 'INTERNAL_ERROR', 'サーバーエラーが発生しました')
