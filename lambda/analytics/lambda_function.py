import json
import os
import boto3
from datetime import datetime, timedelta
from collections import defaultdict

from common.response import success_response, error_response
from common.logger import log_info, log_error
from common.auth import AuthContext
from common.authorization import get_user_role, Role

from aws_lambda_powertools import Logger, Tracer
from aws_lambda_powertools.event_handler import APIGatewayRestResolver, CORSConfig
from aws_lambda_powertools.utilities.typing import LambdaContext

logger = Logger()
tracer = Tracer()
cors_config = CORSConfig(allow_origin="*", max_age=300)
app = APIGatewayRestResolver(cors=cors_config)

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table(os.environ.get('TABLE_NAME', 'incidents'))

@app.get("/analytics/dashboard")
@tracer.capture_method
def get_analytics():
    try:
        auth = AuthContext(app.current_event.raw_event)
        role = get_user_role(auth.claims)
        
        if role != Role.ADMIN:
            return error_response(403, 'FORBIDDEN', '管理者のみアクセス可能です')
        
        log_info('Analytics request started', user_id=auth.user_id)
        
        response = table.scan()
        incidents = response.get('Items', [])
        
        analytics_data = {
            'summary': calculate_summary(incidents),
            'weekly_counts': calculate_weekly_counts(incidents),
            'status_distribution': calculate_status_distribution(incidents),
            'assignee_stats': calculate_assignee_stats(incidents),
            'overdue_incidents': get_overdue_incidents(incidents)
        }
        
        log_info('Analytics completed', incident_count=len(incidents))
        return success_response(analytics_data)
        
    except Exception as e:
        log_error('Analytics failed', error=str(e))
        return error_response(500, 'INTERNAL_ERROR', 'サーバーエラーが発生しました')

def calculate_summary(incidents):
    today = datetime.now().date()
    
    return {
        'total_count': len(incidents),
        'open_count': sum(1 for i in incidents if i['status'] == 'open'),
        'closed_count': sum(1 for i in incidents if i['status'] == 'closed'),
        'overdue_count': sum(1 for i in incidents 
                            if i['status'] == 'open' and i['due_date'] < str(today))
    }

def calculate_weekly_counts(incidents):
    weekly_data = defaultdict(int)
    
    for incident in incidents:
        created_at = datetime.fromisoformat(incident['created_at'].replace('Z', '+00:00'))
        week_key = created_at.strftime('%Y-W%W')
        weekly_data[week_key] += 1
    
    result = []
    today = datetime.now()
    for i in range(12):
        week_date = today - timedelta(weeks=i)
        week_key = week_date.strftime('%Y-W%W')
        result.append({
            'week': week_key,
            'count': weekly_data.get(week_key, 0)
        })
    
    return list(reversed(result))

def calculate_status_distribution(incidents):
    return {
        'open': sum(1 for i in incidents if i['status'] == 'open'),
        'closed': sum(1 for i in incidents if i['status'] == 'closed')
    }

def calculate_assignee_stats(incidents):
    assignee_data = defaultdict(lambda: {'total': 0, 'completed': 0})
    
    for incident in incidents:
        assignee = incident['assignee']
        assignee_data[assignee]['total'] += 1
        if incident['status'] == 'closed':
            assignee_data[assignee]['completed'] += 1
    
    result = []
    for assignee, data in assignee_data.items():
        completion_rate = (data['completed'] / data['total'] * 100) if data['total'] > 0 else 0
        result.append({
            'assignee': assignee,
            'total': data['total'],
            'completed': data['completed'],
            'completion_rate': round(completion_rate, 1)
        })
    
    result.sort(key=lambda x: x['total'], reverse=True)
    return result[:10]

def get_overdue_incidents(incidents):
    today = datetime.now().date()
    overdue = []
    
    for incident in incidents:
        if incident['status'] == 'open' and incident['due_date'] < str(today):
            due_date = datetime.strptime(incident['due_date'], '%Y-%m-%d').date()
            days_overdue = (today - due_date).days
            
            overdue.append({
                'incident_id': incident['incident_id'],
                'title': incident['title'],
                'assignee': incident['assignee'],
                'due_date': incident['due_date'],
                'days_overdue': days_overdue
            })
    
    overdue.sort(key=lambda x: x['days_overdue'], reverse=True)
    return overdue[:20]

@logger.inject_lambda_context
@tracer.capture_lambda_handler
def lambda_handler(event: dict, context: LambdaContext) -> dict:
    return app.resolve(event, context)
