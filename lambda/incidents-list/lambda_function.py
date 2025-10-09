import json
import os
import sys
import boto3
from boto3.dynamodb.conditions import Key

# 共通モジュールのパスを追加
sys.path.append(os.path.join(os.path.dirname(__file__), '..', 'common'))
from response import success_response, error_response
from logger import log_info, log_error

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table(os.environ.get('TABLE_NAME', 'incidents'))

def lambda_handler(event, context):
    """インシデント一覧取得"""
    try:
        log_info('API request started', method='GET', path='/incidents')
        
        # クエリパラメータ取得
        params = event.get('queryStringParameters') or {}
        page = int(params.get('page', 1))
        limit = min(int(params.get('limit', 20)), 100)
        status_filter = params.get('status')
        
        # DynamoDB Scan
        scan_kwargs = {'Limit': limit * page}
        
        if status_filter:
            scan_kwargs['FilterExpression'] = Key('status').eq(status_filter)
        
        response = table.scan(**scan_kwargs)
        items = response.get('Items', [])
        
        # ページネーション処理
        start_idx = (page - 1) * limit
        end_idx = start_idx + limit
        paginated_items = items[start_idx:end_idx]
        
        # レスポンス作成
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
