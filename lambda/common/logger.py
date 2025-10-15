import json
import logging
from datetime import datetime

logger = logging.getLogger()
logger.setLevel(logging.INFO)

def log_info(message, **kwargs):
    """INFOログ出力"""
    logger.info(json.dumps({
        'level': 'INFO',
        'message': message,
        **kwargs
    }, ensure_ascii=False))

def log_error(message, **kwargs):
    """ERRORログ出力"""
    logger.error(json.dumps({
        'level': 'ERROR',
        'message': message,
        **kwargs
    }, ensure_ascii=False))

def log_auth_event(event_type: str, user_id: str, details: dict = None):
    """認証イベントをログ出力"""
    log_data = {
        'event_type': event_type,
        'user_id': user_id,
        'timestamp': datetime.utcnow().isoformat(),
        'details': details or {}
    }
    logger.info(f"AUTH_EVENT: {json.dumps(log_data, ensure_ascii=False)}")

def get_logger(name):
    """ロガーを取得"""
    return logging.getLogger(name)
