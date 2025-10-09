import json

def build_response(status_code, body):
    """共通レスポンスビルダー"""
    return {
        'statusCode': status_code,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type,Authorization'
        },
        'body': json.dumps(body, ensure_ascii=False)
    }

def success_response(data):
    """成功レスポンス"""
    return build_response(200, {
        'status': 'success',
        'data': data
    })

def error_response(status_code, error_code, message):
    """エラーレスポンス"""
    return build_response(status_code, {
        'status': 'error',
        'error': {
            'code': error_code,
            'message': message
        }
    })
