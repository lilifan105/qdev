import json
import pytest
from moto import mock_dynamodb
import boto3
import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'incidents-create'))
from lambda_function import lambda_handler

@pytest.fixture
def dynamodb_table():
    with mock_dynamodb():
        dynamodb = boto3.resource('dynamodb', region_name='ap-northeast-1')
        table = dynamodb.create_table(
            TableName='incidents',
            KeySchema=[{'AttributeName': 'incident_id', 'KeyType': 'HASH'}],
            AttributeDefinitions=[{'AttributeName': 'incident_id', 'AttributeType': 'S'}],
            BillingMode='PAY_PER_REQUEST'
        )
        yield table

def test_create_incident_success(dynamodb_table, monkeypatch):
    """正常系: 全項目入力"""
    monkeypatch.setenv('TABLE_NAME', 'incidents')
    
    event = {
        'body': json.dumps({
            'title': 'テストインシデント',
            'assignee': '山田太郎',
            'due_date': '2024-12-31',
            'content': 'テスト内容です'
        })
    }
    response = lambda_handler(event, None)
    
    assert response['statusCode'] == 200
    body = json.loads(response['body'])
    assert body['status'] == 'success'
    assert body['data']['title'] == 'テストインシデント'
    assert body['data']['status'] == 'open'

def test_create_incident_validation_error_title(dynamodb_table, monkeypatch):
    """異常系: タイトル未入力"""
    monkeypatch.setenv('TABLE_NAME', 'incidents')
    
    event = {
        'body': json.dumps({
            'title': '',
            'assignee': '山田太郎',
            'due_date': '2024-12-31',
            'content': 'テスト内容です'
        })
    }
    response = lambda_handler(event, None)
    
    assert response['statusCode'] == 400
    body = json.loads(response['body'])
    assert body['status'] == 'error'
    assert body['error']['code'] == 'VALIDATION_ERROR'

def test_create_incident_invalid_json(dynamodb_table, monkeypatch):
    """異常系: 不正なJSON"""
    monkeypatch.setenv('TABLE_NAME', 'incidents')
    
    event = {'body': 'invalid json'}
    response = lambda_handler(event, None)
    
    assert response['statusCode'] == 400
