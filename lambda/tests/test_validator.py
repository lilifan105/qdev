import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'common'))
from validator import validate_incident

def test_validate_incident_success():
    """正常系: 全項目正常"""
    data = {
        'title': 'テスト',
        'assignee': '山田',
        'due_date': '2024-12-31',
        'content': 'テスト内容'
    }
    errors = validate_incident(data)
    assert errors == []

def test_validate_incident_multiple_errors():
    """異常系: 複数エラー"""
    data = {
        'title': '',
        'assignee': '',
        'due_date': '2024-12-31',
        'content': 'テスト内容'
    }
    errors = validate_incident(data)
    assert len(errors) == 2

def test_validate_incident_title_too_long():
    """異常系: タイトル超過"""
    data = {
        'title': 'a' * 101,
        'assignee': '山田',
        'due_date': '2024-12-31',
        'content': 'テスト内容'
    }
    errors = validate_incident(data)
    assert len(errors) > 0
