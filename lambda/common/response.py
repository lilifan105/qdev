def success_response(data):
    """成功レスポンス"""
    return {
        'status': 'success',
        'data': data
    }

def error_response(status_code, error_code, message):
    """エラーレスポンス"""
    from aws_lambda_powertools.event_handler import Response
    return Response(
        status_code=status_code,
        content_type='application/json',
        body={
            'status': 'error',
            'error': {
                'code': error_code,
                'message': message
            }
        },
        headers={
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type,Authorization'
        }
    )
