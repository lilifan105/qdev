import json
import os
import sys
import boto3

sys.path.append(os.path.join(os.path.dirname(__file__), '..', 'common'))
from response import success_response, error_response
from logger import log_info, log_error

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table(os.environ.get('TABLE_NAME', 'incidents'))

def lambda_handler(event, context):
    """インシデント削除"""
    try:
        # パスパラメータ取得
        incident_id = event['pathParameters']['id']
        log_info('API request started', method='DELETE', path=f'/incidents/{incident_id}')
        
        # 既存データ確認
        response = table.get_item(Key={'incident_id': incident_id})
        if 'Item' not in response:
            return error_response(404, 'INCIDENT_NOT_FOUND', '指定されたインシデントが見つかりません')
        
        # DynamoDB DeleteItem
        table.delete_item(Key={'incident_id': incident_id})
        
        log_info('Incident deleted', incident_id=incident_id)
        return success_response({'message': 'インシデントを削除しました'})
        
    except KeyError:
        log_error('Missing path parameter')
        return error_response(400, 'VALIDATION_ERROR', 'インシデントIDが指定されていません')
    except Exception as e:
        log_error('API request failed', error=str(e))
        return error_response(500, 'INTERNAL_ERROR', 'サーバーエラーが発生しました')
