resource "aws_api_gateway_rest_api" "incidents_api" {
  name = "${var.environment}-incidents-api"

  endpoint_configuration {
    types = ["REGIONAL"]
  }
}

resource "aws_api_gateway_authorizer" "cognito" {
  name            = "${var.environment}-cognito-authorizer"
  rest_api_id     = aws_api_gateway_rest_api.incidents_api.id
  type            = "COGNITO_USER_POOLS"
  provider_arns   = [var.cognito_user_pool_arn]
  identity_source = "method.request.header.Authorization"
  
  authorizer_result_ttl_in_seconds = 300
}

resource "aws_api_gateway_resource" "proxy" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  parent_id   = aws_api_gateway_rest_api.incidents_api.root_resource_id
  path_part   = "{proxy+}"
}

resource "aws_api_gateway_method" "proxy" {
  rest_api_id   = aws_api_gateway_rest_api.incidents_api.id
  resource_id   = aws_api_gateway_resource.proxy.id
  http_method   = "ANY"
  authorization = "COGNITO_USER_POOLS"
  authorizer_id = aws_api_gateway_authorizer.cognito.id
}

resource "aws_api_gateway_integration" "proxy" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  resource_id = aws_api_gateway_resource.proxy.id
  http_method = aws_api_gateway_method.proxy.http_method

  integration_http_method = "POST"
  type                    = "AWS_PROXY"
  uri                     = var.lambda_function.invoke_arn
}

resource "aws_api_gateway_method" "proxy_options" {
  rest_api_id   = aws_api_gateway_rest_api.incidents_api.id
  resource_id   = aws_api_gateway_resource.proxy.id
  http_method   = "OPTIONS"
  authorization = "NONE"
}

resource "aws_api_gateway_integration" "proxy_options" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  resource_id = aws_api_gateway_resource.proxy.id
  http_method = aws_api_gateway_method.proxy_options.http_method
  type        = "MOCK"

  request_templates = {
    "application/json" = "{\"statusCode\": 200}"
  }
}

resource "aws_api_gateway_method_response" "proxy_options" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  resource_id = aws_api_gateway_resource.proxy.id
  http_method = aws_api_gateway_method.proxy_options.http_method
  status_code = "200"

  response_parameters = {
    "method.response.header.Access-Control-Allow-Headers" = true
    "method.response.header.Access-Control-Allow-Methods" = true
    "method.response.header.Access-Control-Allow-Origin"  = true
  }
}

resource "aws_api_gateway_integration_response" "proxy_options" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  resource_id = aws_api_gateway_resource.proxy.id
  http_method = aws_api_gateway_method.proxy_options.http_method
  status_code = aws_api_gateway_method_response.proxy_options.status_code

  response_parameters = {
    "method.response.header.Access-Control-Allow-Headers" = "'Content-Type,Authorization'"
    "method.response.header.Access-Control-Allow-Methods" = "'GET,POST,PUT,DELETE,OPTIONS'"
    "method.response.header.Access-Control-Allow-Origin"  = "'*'"
  }
}

resource "aws_api_gateway_method" "proxy_root" {
  rest_api_id   = aws_api_gateway_rest_api.incidents_api.id
  resource_id   = aws_api_gateway_rest_api.incidents_api.root_resource_id
  http_method   = "ANY"
  authorization = "COGNITO_USER_POOLS"
  authorizer_id = aws_api_gateway_authorizer.cognito.id
}

resource "aws_api_gateway_integration" "proxy_root" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  resource_id = aws_api_gateway_rest_api.incidents_api.root_resource_id
  http_method = aws_api_gateway_method.proxy_root.http_method

  integration_http_method = "POST"
  type                    = "AWS_PROXY"
  uri                     = var.lambda_function.invoke_arn
}

resource "aws_api_gateway_method" "proxy_root_options" {
  rest_api_id   = aws_api_gateway_rest_api.incidents_api.id
  resource_id   = aws_api_gateway_rest_api.incidents_api.root_resource_id
  http_method   = "OPTIONS"
  authorization = "NONE"
}

resource "aws_api_gateway_integration" "proxy_root_options" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  resource_id = aws_api_gateway_rest_api.incidents_api.root_resource_id
  http_method = aws_api_gateway_method.proxy_root_options.http_method
  type        = "MOCK"

  request_templates = {
    "application/json" = "{\"statusCode\": 200}"
  }
}

resource "aws_api_gateway_method_response" "proxy_root_options" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  resource_id = aws_api_gateway_rest_api.incidents_api.root_resource_id
  http_method = aws_api_gateway_method.proxy_root_options.http_method
  status_code = "200"

  response_parameters = {
    "method.response.header.Access-Control-Allow-Headers" = true
    "method.response.header.Access-Control-Allow-Methods" = true
    "method.response.header.Access-Control-Allow-Origin"  = true
  }
}

resource "aws_api_gateway_integration_response" "proxy_root_options" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  resource_id = aws_api_gateway_rest_api.incidents_api.root_resource_id
  http_method = aws_api_gateway_method.proxy_root_options.http_method
  status_code = aws_api_gateway_method_response.proxy_root_options.status_code

  response_parameters = {
    "method.response.header.Access-Control-Allow-Headers" = "'Content-Type,Authorization'"
    "method.response.header.Access-Control-Allow-Methods" = "'GET,POST,PUT,DELETE,OPTIONS'"
    "method.response.header.Access-Control-Allow-Origin"  = "'*'"
  }
}

resource "aws_lambda_permission" "api_gateway" {
  statement_id  = "AllowAPIGatewayInvoke"
  action        = "lambda:InvokeFunction"
  function_name = var.lambda_function.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_api_gateway_rest_api.incidents_api.execution_arn}/*/*"
}

resource "aws_api_gateway_deployment" "incidents" {
  depends_on = [
    aws_api_gateway_integration.proxy,
    aws_api_gateway_integration.proxy_root,
    aws_api_gateway_integration_response.proxy_options,
    aws_api_gateway_integration_response.proxy_root_options,
    aws_api_gateway_integration.dashboard_get,
    aws_api_gateway_integration_response.dashboard_options,
    aws_api_gateway_integration.users_search_get
  ]

  rest_api_id = aws_api_gateway_rest_api.incidents_api.id

  triggers = {
    redeployment = sha1(jsonencode([
      aws_api_gateway_integration.proxy.id,
      aws_api_gateway_integration.proxy_root.id,
      aws_api_gateway_integration_response.proxy_options.id,
      aws_api_gateway_integration_response.proxy_root_options.id,
      aws_api_gateway_integration.dashboard_get.id,
      aws_api_gateway_integration_response.dashboard_options.id,
      aws_api_gateway_integration.users_search_get.id,
    ]))
  }

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_api_gateway_stage" "incidents" {
  deployment_id = aws_api_gateway_deployment.incidents.id
  rest_api_id   = aws_api_gateway_rest_api.incidents_api.id
  stage_name    = var.environment
}
