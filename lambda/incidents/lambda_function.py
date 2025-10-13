import json
import os
import sys
import boto3
import uuid
from datetime import datetime

# commonモジュールは同じディレクトリにコピーされる
from common.response import success_response, error_response
from common.validator import validate_incident
from common.logger import log_info, log_error

from aws_lambda_powertools import Logger, Tracer
from aws_lambda_powertools.event_handler import APIGatewayRestResolver, CORSConfig
from aws_lambda_powertools.utilities.typing import LambdaContext

logger = Logger()
tracer = Tracer()
cors_config = CORSConfig(allow_origin="*", max_age=300)
app = APIGatewayRestResolver(cors=cors_config)

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table(os.environ.get('TABLE_NAME', 'incidents'))

@app.get("/incidents")
@tracer.capture_method
def list_incidents():
    """インシデント一覧取得"""
    try:
        log_info('API request started', method='GET', path='/incidents')
        
        params = app.current_event.query_string_parameters or {}
        page = int(params.get('page', 1))
        limit = min(int(params.get('limit', 20)), 100)
        status_filter = params.get('status')
        
        scan_kwargs = {'Limit': limit * page}
        if status_filter:
            from boto3.dynamodb.conditions import Key
            scan_kwargs['FilterExpression'] = Key('status').eq(status_filter)
        
        response = table.scan(**scan_kwargs)
        items = response.get('Items', [])
        
        start_idx = (page - 1) * limit
        end_idx = start_idx + limit
        paginated_items = items[start_idx:end_idx]
        
        result = {
            'incidents': paginated_items,
            'pagination': {
                'current_page': page,
                'total_pages': (len(items) + limit - 1) // limit,
                'total_count': len(items),
                'limit': limit
            }
        }
        
        log_info('API request completed', status_code=200, count=len(paginated_items))
        return success_response(result)
        
    except Exception as e:
        log_error('API request failed', error=str(e))
        return error_response(500, 'INTERNAL_ERROR', 'サーバーエラーが発生しました')

@app.get("/incidents/<incident_id>")
@tracer.capture_method
def get_incident(incident_id: str):
    """インシデント詳細取得"""
    try:
        log_info('API request started', method='GET', path=f'/incidents/{incident_id}')
        
        response = table.get_item(Key={'incident_id': incident_id})
        item = response.get('Item')
        
        if not item:
            log_info('Incident not found', incident_id=incident_id)
            return error_response(404, 'INCIDENT_NOT_FOUND', '指定されたインシデントが見つかりません')
        
        log_info('API request completed', status_code=200, incident_id=incident_id)
        return success_response(item)
        
    except Exception as e:
        log_error('API request failed', error=str(e))
        return error_response(500, 'INTERNAL_ERROR', 'サーバーエラーが発生しました')

@app.post("/incidents")
@tracer.capture_method
def create_incident():
    """インシデント登録"""
    try:
        log_info('API request started', method='POST', path='/incidents')
        
        body = app.current_event.json_body
        
        errors = validate_incident(body)
        if errors:
            log_info('Validation error', errors=errors)
            return error_response(400, 'VALIDATION_ERROR', 'バリデーションエラー')
        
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
            'created_by': 'system'
        }
        
        table.put_item(Item=item)
        
        log_info('Incident created', incident_id=incident_id)
        return success_response(item)
        
    except json.JSONDecodeError:
        log_error('Invalid JSON')
        return error_response(400, 'VALIDATION_ERROR', '不正なJSONフォーマットです')
    except Exception as e:
        log_error('API request failed', error=str(e))
        return error_response(500, 'INTERNAL_ERROR', 'サーバーエラーが発生しました')

@app.put("/incidents/<incident_id>")
@tracer.capture_method
def update_incident(incident_id: str):
    """インシデント更新"""
    try:
        log_info('API request started', method='PUT', path=f'/incidents/{incident_id}')
        
        body = app.current_event.json_body
        
        errors = validate_incident(body, is_update=True)
        if errors:
            log_info('Validation error', errors=errors)
            return error_response(400, 'VALIDATION_ERROR', 'バリデーションエラー')
        
        response = table.get_item(Key={'incident_id': incident_id})
        if 'Item' not in response:
            return error_response(404, 'INCIDENT_NOT_FOUND', '指定されたインシデントが見つかりません')
        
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
        
        if body.get('completed_date'):
            update_expr += ', completed_date=:cd'
            expr_values[':cd'] = body['completed_date']
        
        response = table.update_item(
            Key={'incident_id': incident_id},
            UpdateExpression=update_expr,
            ExpressionAttributeValues=expr_values,
            ExpressionAttributeNames=expr_names,
            ReturnValues='ALL_NEW'
        )
        
        log_info('Incident updated', incident_id=incident_id)
        return success_response(response['Attributes'])
        
    except json.JSONDecodeError:
        log_error('Invalid JSON')
        return error_response(400, 'VALIDATION_ERROR', '不正なJSONフォーマットです')
    except Exception as e:
        log_error('API request failed', error=str(e))
        return error_response(500, 'INTERNAL_ERROR', 'サーバーエラーが発生しました')

@app.delete("/incidents/<incident_id>")
@tracer.capture_method
def delete_incident(incident_id: str):
    """インシデント削除"""
    try:
        log_info('API request started', method='DELETE', path=f'/incidents/{incident_id}')
        
        response = table.get_item(Key={'incident_id': incident_id})
        if 'Item' not in response:
            return error_response(404, 'INCIDENT_NOT_FOUND', '指定されたインシデントが見つかりません')
        
        table.delete_item(Key={'incident_id': incident_id})
        
        log_info('Incident deleted', incident_id=incident_id)
        return success_response({'message': 'インシデントを削除しました'})
        
    except Exception as e:
        log_error('API request failed', error=str(e))
        return error_response(500, 'INTERNAL_ERROR', 'サーバーエラーが発生しました')

@logger.inject_lambda_context
@tracer.capture_lambda_handler
def lambda_handler(event: dict, context: LambdaContext) -> dict:
    return app.resolve(event, context)
