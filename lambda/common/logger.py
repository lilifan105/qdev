import json
import logging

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
