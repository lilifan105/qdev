import json
import pytest
from moto import mock_dynamodb
import boto3
import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'incidents-list'))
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
        
        # テストデータ投入
        table.put_item(Item={
            'incident_id': 'test-id-1',
            'title': 'テスト1',
            'assignee': '山田',
            'due_date': '2024-12-31',
            'content': 'テスト内容1',
            'status': 'open'
        })
        table.put_item(Item={
            'incident_id': 'test-id-2',
            'title': 'テスト2',
            'assignee': '佐藤',
            'due_date': '2024-12-31',
            'content': 'テスト内容2',
            'status': 'closed'
        })
        
        yield table

def test_list_incidents_success(dynamodb_table, monkeypatch):
    """正常系: デフォルトパラメータ"""
    monkeypatch.setenv('TABLE_NAME', 'incidents')
    
    event = {'queryStringParameters': None}
    response = lambda_handler(event, None)
    
    assert response['statusCode'] == 200
    body = json.loads(response['body'])
    assert body['status'] == 'success'
    assert 'incidents' in body['data']
    assert len(body['data']['incidents']) == 2

def test_list_incidents_with_pagination(dynamodb_table, monkeypatch):
    """正常系: ページ指定"""
    monkeypatch.setenv('TABLE_NAME', 'incidents')
    
    event = {'queryStringParameters': {'page': '1', 'limit': '1'}}
    response = lambda_handler(event, None)
    
    assert response['statusCode'] == 200
    body = json.loads(response['body'])
    assert len(body['data']['incidents']) == 1
    assert body['data']['pagination']['limit'] == 1
