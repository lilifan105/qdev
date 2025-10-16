resource "aws_api_gateway_resource" "users" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  parent_id   = aws_api_gateway_rest_api.incidents_api.root_resource_id
  path_part   = "users"
}

resource "aws_api_gateway_resource" "users_search" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  parent_id   = aws_api_gateway_resource.users.id
  path_part   = "search"
}

resource "aws_api_gateway_method" "users_search_get" {
  rest_api_id   = aws_api_gateway_rest_api.incidents_api.id
  resource_id   = aws_api_gateway_resource.users_search.id
  http_method   = "GET"
  authorization = "COGNITO_USER_POOLS"
  authorizer_id = aws_api_gateway_authorizer.cognito.id
}

resource "aws_api_gateway_integration" "users_search_get" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  resource_id = aws_api_gateway_resource.users_search.id
  http_method = aws_api_gateway_method.users_search_get.http_method

  integration_http_method = "POST"
  type                    = "AWS_PROXY"
  uri                     = var.users_lambda_function.invoke_arn
}

resource "aws_lambda_permission" "users_api_gateway" {
  statement_id  = "AllowAPIGatewayInvokeUsers"
  action        = "lambda:InvokeFunction"
  function_name = var.users_lambda_function.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_api_gateway_rest_api.incidents_api.execution_arn}/*/*"
}
