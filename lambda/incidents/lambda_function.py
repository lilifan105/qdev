import json
import os
import sys
import boto3
import uuid
from datetime import datetime

# commonモジュールは同じディレクトリにコピーされる
from common.response import success_response, error_response
from common.validator import validate_incident
from common.logger import log_info, log_error, log_auth_event
from common.auth import AuthContext
from common.authorization import get_user_role, check_permission, check_owner_or_admin, Permission

from aws_lambda_powertools import Logger, Tracer
from aws_lambda_powertools.event_handler import APIGatewayRestResolver, CORSConfig
from aws_lambda_powertools.utilities.typing import LambdaContext

logger = Logger()
tracer = Tracer()
cors_config = CORSConfig(allow_origin="*", max_age=300)
app = APIGatewayRestResolver(cors=cors_config)

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table(os.environ.get('TABLE_NAME', 'incidents'))
s3_client = boto3.client('s3')
cognito_client = boto3.client('cognito-idp')
USER_POOL_ID = os.environ.get('COGNITO_USER_POOL_ID')

BUCKET_NAME = os.environ.get('BUCKET_NAME', '')
REGION = os.environ.get('REGION', 'ap-northeast-1')
ALLOWED_EXTENSIONS = os.environ.get('ALLOWED_EXTENSIONS', 'jpg,jpeg,png,gif').split(',')
MAX_FILE_SIZE = int(os.environ.get('MAX_FILE_SIZE', '5242880'))
PRESIGNED_URL_EXPIRATION = int(os.environ.get('PRESIGNED_URL_EXPIRATION', '300'))

def get_user_name(user_id: str) -> str:
    """CognitoユーザーIDから名前を取得"""
    try:
        response = cognito_client.admin_get_user(UserPoolId=USER_POOL_ID, Username=user_id)
        name = next((attr['Value'] for attr in response['UserAttributes'] if attr['Name'] == 'name'), user_id)
        return name
    except:
        return user_id

def enrich_incidents_with_names(items):
    """インシデントリストにassignee_nameを追加"""
    for item in items:
        if item.get('assignee'):
            item['assignee_name'] = get_user_name(item['assignee'])
    return items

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
        
        # assignee名を追加
        enrich_incidents_with_names(paginated_items)
        
        # S3キーから署名付きURLを生成
        for item in paginated_items:
            if item.get('image_urls'):
                item['image_urls'] = [s3_client.generate_presigned_url(
                    'get_object',
                    Params={'Bucket': BUCKET_NAME, 'Key': key},
                    ExpiresIn=PRESIGNED_URL_EXPIRATION
                ) for key in item['image_urls'] if key]
        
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

@app.get("/incidents/search")
@tracer.capture_method
def search_incidents():
    """インシデント検索"""
    try:
        auth = AuthContext(app.current_event.raw_event)
        role = get_user_role(auth.claims)
        check_permission(role, Permission.READ)
        
        params = app.current_event.query_string_parameters or {}
        keyword = params.get('keyword', '').strip()
        assignee = params.get('assignee', '').strip()
        status = params.get('status', '').strip()
        due_date_from = params.get('due_date_from', '').strip()
        due_date_to = params.get('due_date_to', '').strip()
        page = int(params.get('page', 1))
        limit = min(int(params.get('limit', 20)), 100)
        
        # フィルター式構築
        from boto3.dynamodb.conditions import Attr
        filter_expr = None
        
        if keyword:
            filter_expr = Attr('title').contains(keyword) | Attr('content').contains(keyword)
        if assignee:
            expr = Attr('assignee').eq(assignee)
            filter_expr = filter_expr & expr if filter_expr else expr
        if status:
            expr = Attr('status').eq(status)
            filter_expr = filter_expr & expr if filter_expr else expr
        if due_date_from:
            expr = Attr('due_date').gte(due_date_from)
            filter_expr = filter_expr & expr if filter_expr else expr
        if due_date_to:
            expr = Attr('due_date').lte(due_date_to)
            filter_expr = filter_expr & expr if filter_expr else expr
        
        scan_kwargs = {}
        if filter_expr:
            scan_kwargs['FilterExpression'] = filter_expr
        
        response = table.scan(**scan_kwargs)
        items = response.get('Items', [])
        
        start_idx = (page - 1) * limit
        end_idx = start_idx + limit
        paginated_items = items[start_idx:end_idx]
        
        # assignee名を追加
        enrich_incidents_with_names(paginated_items)
        
        result = {
            'incidents': paginated_items,
            'pagination': {
                'current_page': page,
                'total_pages': (len(items) + limit - 1) // limit,
                'total_count': len(items),
                'limit': limit
            }
        }
        
        log_info('Search completed', count=len(items))
        return success_response(result)
        
    except PermissionError as e:
        return error_response(403, 'FORBIDDEN', str(e))
    except Exception as e:
        log_error('Search failed', error=str(e))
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
        
        # assignee名を追加
        if item.get('assignee'):
            item['assignee_name'] = get_user_name(item['assignee'])
        
        # S3キーから署名付きURLを生成
        if item.get('image_urls'):
            item['image_urls'] = [s3_client.generate_presigned_url(
                'get_object',
                Params={'Bucket': BUCKET_NAME, 'Key': key},
                ExpiresIn=PRESIGNED_URL_EXPIRATION
            ) for key in item['image_urls'] if key]
        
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
        auth = AuthContext(app.current_event.raw_event)
        role = get_user_role(auth.claims)
        log_info('API request started', method='POST', path='/incidents', user_id=auth.user_id, role=role.value)
        
        # 作成権限チェック
        try:
            check_permission(role, Permission.CREATE)
        except PermissionError as e:
            log_error('Permission denied', user_id=auth.user_id, role=role.value, permission='create')
            return error_response(403, 'FORBIDDEN', str(e))
        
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
            'created_by': auth.user_id or 'system',
            'created_by_email': auth.email or '',
            'created_by_name': auth.name or ''
        }
        
        table.put_item(Item=item)
        
        if auth.is_authenticated():
            log_auth_event('INCIDENT_CREATED', auth.user_id, {
                'incident_id': incident_id,
                'email': auth.email
            })
        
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
        auth = AuthContext(app.current_event.raw_event)
        role = get_user_role(auth.claims)
        log_info('API request started', method='PUT', path=f'/incidents/{incident_id}', user_id=auth.user_id, role=role.value)
        
        # 更新権限チェック
        try:
            check_permission(role, Permission.UPDATE)
        except PermissionError as e:
            log_error('Permission denied', user_id=auth.user_id, role=role.value, permission='update')
            return error_response(403, 'FORBIDDEN', str(e))
        
        body = app.current_event.json_body
        
        errors = validate_incident(body, is_update=True)
        if errors:
            log_info('Validation error', errors=errors)
            return error_response(400, 'VALIDATION_ERROR', 'バリデーションエラー')
        
        response = table.get_item(Key={'incident_id': incident_id})
        if 'Item' not in response:
            return error_response(404, 'INCIDENT_NOT_FOUND', '指定されたインシデントが見つかりません')
        
        # 所有者または管理者チェック
        try:
            check_owner_or_admin(role, auth.user_id, response['Item'])
        except PermissionError as e:
            log_error('Not owner', user_id=auth.user_id, incident_id=incident_id)
            return error_response(403, 'NOT_OWNER', str(e))
        
        now = datetime.utcnow().isoformat() + 'Z'
        
        # 空の画像URLをフィルタリング
        image_urls = [url for url in body.get('image_urls', []) if url]
        
        update_expr = 'SET title=:t, assignee=:a, due_date=:d, content=:c, #s=:st, image_urls=:img, updated_at=:u, updated_by=:ub'
        expr_values = {
            ':t': body['title'],
            ':a': body['assignee'],
            ':d': body['due_date'],
            ':c': body['content'],
            ':st': body.get('status', 'open'),
            ':img': image_urls,
            ':u': now,
            ':ub': auth.user_id or 'system'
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
        
        if auth.is_authenticated():
            log_auth_event('INCIDENT_UPDATED', auth.user_id, {
                'incident_id': incident_id,
                'email': auth.email
            })
        
        log_info('Incident updated', incident_id=incident_id)
        return success_response(response['Attributes'])
        
    except json.JSONDecodeError:
        log_error('Invalid JSON')
        return error_response(400, 'VALIDATION_ERROR', '不正なJSONフォーマットです')
    except Exception as e:
        log_error('API request failed', error=str(e))
        return error_response(500, 'INTERNAL_ERROR', 'サーバーエラーが発生しました')

@app.post("/incidents/upload-url")
@tracer.capture_method
def generate_upload_url():
    """画像アップロード用署名付きURL生成"""
    try:
        auth = AuthContext(app.current_event.raw_event)
        role = get_user_role(auth.claims)
        log_info('API request started', method='POST', path='/incidents/upload-url', user_id=auth.user_id, role=role.value)
        
        # 作成権限チェック
        try:
            check_permission(role, Permission.CREATE)
        except PermissionError as e:
            log_error('Permission denied', user_id=auth.user_id, role=role.value, permission='create')
            return error_response(403, 'FORBIDDEN', str(e))
        
        body = app.current_event.json_body
        file_name = body.get('file_name')
        content_type = body.get('content_type')
        
        if not file_name or not content_type:
            return error_response(400, 'VALIDATION_ERROR', 'file_nameとcontent_typeは必須です')
        
        # ファイル拡張子チェック
        ext = file_name.split('.')[-1].lower()
        if ext not in ALLOWED_EXTENSIONS:
            log_error('Invalid file type', file_name=file_name, extension=ext)
            return error_response(400, 'INVALID_FILE_TYPE', 
                'サポートされていないファイル形式です。JPEG、PNG、GIFのみアップロード可能です。')
        
        # Content-Typeチェック
        allowed_types = ['image/jpeg', 'image/png', 'image/gif']
        if content_type not in allowed_types:
            log_error('Invalid content type', content_type=content_type)
            return error_response(400, 'INVALID_CONTENT_TYPE', '不正なContent-Typeです')
        
        # ユニークなファイル名生成
        unique_file_name = f"{uuid.uuid4()}.{ext}"
        s3_key = f"images/{unique_file_name}"
        
        # 署名付きURL生成(アップロード用)
        upload_url = s3_client.generate_presigned_url(
            'put_object',
            Params={
                'Bucket': BUCKET_NAME,
                'Key': s3_key,
                'ContentType': content_type
            },
            ExpiresIn=PRESIGNED_URL_EXPIRATION,
            HttpMethod='PUT'
        )
        
        result = {
            'upload_url': upload_url,
            's3_key': s3_key,
            'expires_in': PRESIGNED_URL_EXPIRATION
        }
        
        log_info('Presigned URL generated', s3_key=s3_key, expires_in=PRESIGNED_URL_EXPIRATION)
        return success_response(result)
        
    except json.JSONDecodeError:
        log_error('Invalid JSON')
        return error_response(400, 'VALIDATION_ERROR', '不正なJSONフォーマットです')
    except Exception as e:
        log_error('Failed to generate presigned URL', error=str(e))
        return error_response(500, 'INTERNAL_ERROR', 'サーバーエラーが発生しました')

@app.get("/incidents/image-url")
@tracer.capture_method
def get_image_url():
    """画像取得用署名付きURL生成"""
    try:
        params = app.current_event.query_string_parameters or {}
        s3_key = params.get('s3_key')
        
        if not s3_key:
            return error_response(400, 'VALIDATION_ERROR', 's3_keyは必須です')
        
        image_url = s3_client.generate_presigned_url(
            'get_object',
            Params={
                'Bucket': BUCKET_NAME,
                'Key': s3_key
            },
            ExpiresIn=PRESIGNED_URL_EXPIRATION
        )
        
        return success_response({'image_url': image_url, 'expires_in': PRESIGNED_URL_EXPIRATION})
        
    except Exception as e:
        log_error('Failed to generate image URL', error=str(e))
        return error_response(500, 'INTERNAL_ERROR', 'サーバーエラーが発生しました')

@app.delete("/incidents/<incident_id>")
@tracer.capture_method
def delete_incident(incident_id: str):
    """インシデント削除"""
    try:
        auth = AuthContext(app.current_event.raw_event)
        role = get_user_role(auth.claims)
        log_info('API request started', method='DELETE', path=f'/incidents/{incident_id}', user_id=auth.user_id, role=role.value)
        
        # 削除権限チェック
        try:
            check_permission(role, Permission.DELETE)
        except PermissionError as e:
            log_error('Permission denied', user_id=auth.user_id, role=role.value, permission='delete')
            return error_response(403, 'FORBIDDEN', str(e))
        
        response = table.get_item(Key={'incident_id': incident_id})
        if 'Item' not in response:
            return error_response(404, 'INCIDENT_NOT_FOUND', '指定されたインシデントが見つかりません')
        
        # 所有者または管理者チェック
        try:
            check_owner_or_admin(role, auth.user_id, response['Item'])
        except PermissionError as e:
            log_error('Not owner', user_id=auth.user_id, incident_id=incident_id)
            return error_response(403, 'NOT_OWNER', str(e))
        
        table.delete_item(Key={'incident_id': incident_id})
        
        if auth.is_authenticated():
            log_auth_event('INCIDENT_DELETED', auth.user_id, {
                'incident_id': incident_id,
                'email': auth.email
            })
        
        log_info('Incident deleted', incident_id=incident_id)
        return success_response({'message': 'インシデントを削除しました'})
        
    except Exception as e:
        log_error('API request failed', error=str(e))
        return error_response(500, 'INTERNAL_ERROR', 'サーバーエラーが発生しました')

@logger.inject_lambda_context
@tracer.capture_lambda_handler
def lambda_handler(event: dict, context: LambdaContext) -> dict:
    return app.resolve(event, context)
