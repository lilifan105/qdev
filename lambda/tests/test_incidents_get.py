import json
import pytest
from moto import mock_dynamodb
import boto3
import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'incidents-get'))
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
        
        table.put_item(Item={
            'incident_id': 'test-id-1',
            'title': 'テスト1',
            'assignee': '山田',
            'due_date': '2024-12-31',
            'content': 'テスト内容1',
            'status': 'open'
        })
        
        yield table

def test_get_incident_success(dynamodb_table, monkeypatch):
    """正常系: 存在するID"""
    monkeypatch.setenv('TABLE_NAME', 'incidents')
    
    event = {'pathParameters': {'id': 'test-id-1'}}
    response = lambda_handler(event, None)
    
    assert response['statusCode'] == 200
    body = json.loads(response['body'])
    assert body['status'] == 'success'
    assert body['data']['incident_id'] == 'test-id-1'

def test_get_incident_not_found(dynamodb_table, monkeypatch):
    """異常系: 存在しないID"""
    monkeypatch.setenv('TABLE_NAME', 'incidents')
    
    event = {'pathParameters': {'id': 'invalid-id'}}
    response = lambda_handler(event, None)
    
    assert response['statusCode'] == 404
    body = json.loads(response['body'])
    assert body['status'] == 'error'
    assert body['error']['code'] == 'INCIDENT_NOT_FOUND'
