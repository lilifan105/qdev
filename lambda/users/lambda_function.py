import os
import boto3
from aws_lambda_powertools.event_handler import APIGatewayRestResolver, CORSConfig

cors_config = CORSConfig(allow_origin="*", max_age=300)
app = APIGatewayRestResolver(cors=cors_config)

cognito_client = boto3.client('cognito-idp')
USER_POOL_ID = os.environ.get('COGNITO_USER_POOL_ID')

@app.get("/users/search")
def search_users():
    params = app.current_event.query_string_parameters or {}
    query = params.get('q', '').strip()
    limit = min(int(params.get('limit', 20)), 100)
    
    users = []
    pagination_token = None
    
    while len(users) < limit:
        list_params = {'UserPoolId': USER_POOL_ID, 'Limit': 60}
        if pagination_token:
            list_params['PaginationToken'] = pagination_token
        
        response = cognito_client.list_users(**list_params)
        
        for user in response.get('Users', []):
            email = next((attr['Value'] for attr in user['Attributes'] if attr['Name'] == 'email'), '')
            name = next((attr['Value'] for attr in user['Attributes'] if attr['Name'] == 'name'), email)
            
            if query.lower() in name.lower() or query.lower() in email.lower() or not query:
                users.append({'id': user['Username'], 'name': name, 'email': email})
                if len(users) >= limit:
                    break
        
        pagination_token = response.get('PaginationToken')
        if not pagination_token:
            break
    
    return {'status': 'success', 'data': {'users': users[:limit]}}

def lambda_handler(event, context):
    return app.resolve(event, context)
