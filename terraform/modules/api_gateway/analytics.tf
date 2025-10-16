resource "aws_api_gateway_resource" "analytics" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  parent_id   = aws_api_gateway_rest_api.incidents_api.root_resource_id
  path_part   = "analytics"
}

resource "aws_api_gateway_resource" "dashboard" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  parent_id   = aws_api_gateway_resource.analytics.id
  path_part   = "dashboard"
}

resource "aws_api_gateway_method" "dashboard_get" {
  rest_api_id   = aws_api_gateway_rest_api.incidents_api.id
  resource_id   = aws_api_gateway_resource.dashboard.id
  http_method   = "GET"
  authorization = "COGNITO_USER_POOLS"
  authorizer_id = aws_api_gateway_authorizer.cognito.id
}

resource "aws_api_gateway_integration" "dashboard_get" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  resource_id = aws_api_gateway_resource.dashboard.id
  http_method = aws_api_gateway_method.dashboard_get.http_method

  integration_http_method = "POST"
  type                    = "AWS_PROXY"
  uri                     = var.analytics_lambda_function.invoke_arn
}

resource "aws_api_gateway_method" "dashboard_options" {
  rest_api_id   = aws_api_gateway_rest_api.incidents_api.id
  resource_id   = aws_api_gateway_resource.dashboard.id
  http_method   = "OPTIONS"
  authorization = "NONE"
}

resource "aws_api_gateway_integration" "dashboard_options" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  resource_id = aws_api_gateway_resource.dashboard.id
  http_method = aws_api_gateway_method.dashboard_options.http_method
  type        = "MOCK"

  request_templates = {
    "application/json" = "{\"statusCode\": 200}"
  }
}

resource "aws_api_gateway_method_response" "dashboard_options" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  resource_id = aws_api_gateway_resource.dashboard.id
  http_method = aws_api_gateway_method.dashboard_options.http_method
  status_code = "200"

  response_parameters = {
    "method.response.header.Access-Control-Allow-Headers" = true
    "method.response.header.Access-Control-Allow-Methods" = true
    "method.response.header.Access-Control-Allow-Origin"  = true
  }
}

resource "aws_api_gateway_integration_response" "dashboard_options" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  resource_id = aws_api_gateway_resource.dashboard.id
  http_method = aws_api_gateway_method.dashboard_options.http_method
  status_code = aws_api_gateway_method_response.dashboard_options.status_code

  response_parameters = {
    "method.response.header.Access-Control-Allow-Headers" = "'Content-Type,Authorization'"
    "method.response.header.Access-Control-Allow-Methods" = "'GET,OPTIONS'"
    "method.response.header.Access-Control-Allow-Origin"  = "'*'"
  }
}

resource "aws_lambda_permission" "analytics_api_gateway" {
  statement_id  = "AllowAPIGatewayInvokeAnalytics"
  action        = "lambda:InvokeFunction"
  function_name = var.analytics_lambda_function.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_api_gateway_rest_api.incidents_api.execution_arn}/*/*"
}
