resource "aws_api_gateway_rest_api" "incidents_api" {
  name = "${var.environment}-incidents-api"

  endpoint_configuration {
    types = ["REGIONAL"]
  }
}

resource "aws_api_gateway_resource" "incidents" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  parent_id   = aws_api_gateway_rest_api.incidents_api.root_resource_id
  path_part   = "incidents"
}

resource "aws_api_gateway_resource" "incident_id" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  parent_id   = aws_api_gateway_resource.incidents.id
  path_part   = "{id}"
}

# GET /incidents (list)
resource "aws_api_gateway_method" "get_incidents" {
  rest_api_id   = aws_api_gateway_rest_api.incidents_api.id
  resource_id   = aws_api_gateway_resource.incidents.id
  http_method   = "GET"
  authorization = "NONE"
}

resource "aws_api_gateway_integration" "get_incidents" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  resource_id = aws_api_gateway_resource.incidents.id
  http_method = aws_api_gateway_method.get_incidents.http_method

  integration_http_method = "POST"
  type                    = "AWS_PROXY"
  uri                     = var.lambda_functions["incidents-list"].invoke_arn
}

# POST /incidents (create)
resource "aws_api_gateway_method" "post_incidents" {
  rest_api_id   = aws_api_gateway_rest_api.incidents_api.id
  resource_id   = aws_api_gateway_resource.incidents.id
  http_method   = "POST"
  authorization = "NONE"
}

resource "aws_api_gateway_integration" "post_incidents" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  resource_id = aws_api_gateway_resource.incidents.id
  http_method = aws_api_gateway_method.post_incidents.http_method

  integration_http_method = "POST"
  type                    = "AWS_PROXY"
  uri                     = var.lambda_functions["incidents-create"].invoke_arn
}

# GET /incidents/{id} (get)
resource "aws_api_gateway_method" "get_incident" {
  rest_api_id   = aws_api_gateway_rest_api.incidents_api.id
  resource_id   = aws_api_gateway_resource.incident_id.id
  http_method   = "GET"
  authorization = "NONE"
}

resource "aws_api_gateway_integration" "get_incident" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  resource_id = aws_api_gateway_resource.incident_id.id
  http_method = aws_api_gateway_method.get_incident.http_method

  integration_http_method = "POST"
  type                    = "AWS_PROXY"
  uri                     = var.lambda_functions["incidents-get"].invoke_arn
}

# PUT /incidents/{id} (update)
resource "aws_api_gateway_method" "put_incident" {
  rest_api_id   = aws_api_gateway_rest_api.incidents_api.id
  resource_id   = aws_api_gateway_resource.incident_id.id
  http_method   = "PUT"
  authorization = "NONE"
}

resource "aws_api_gateway_integration" "put_incident" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  resource_id = aws_api_gateway_resource.incident_id.id
  http_method = aws_api_gateway_method.put_incident.http_method

  integration_http_method = "POST"
  type                    = "AWS_PROXY"
  uri                     = var.lambda_functions["incidents-update"].invoke_arn
}

# DELETE /incidents/{id} (delete)
resource "aws_api_gateway_method" "delete_incident" {
  rest_api_id   = aws_api_gateway_rest_api.incidents_api.id
  resource_id   = aws_api_gateway_resource.incident_id.id
  http_method   = "DELETE"
  authorization = "NONE"
}

resource "aws_api_gateway_integration" "delete_incident" {
  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  resource_id = aws_api_gateway_resource.incident_id.id
  http_method = aws_api_gateway_method.delete_incident.http_method

  integration_http_method = "POST"
  type                    = "AWS_PROXY"
  uri                     = var.lambda_functions["incidents-delete"].invoke_arn
}

# Lambda permissions
resource "aws_lambda_permission" "api_gateway" {
  for_each = var.lambda_functions

  statement_id  = "AllowAPIGatewayInvoke"
  action        = "lambda:InvokeFunction"
  function_name = each.value.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_api_gateway_rest_api.incidents_api.execution_arn}/*/*"
}

# Deployment
resource "aws_api_gateway_deployment" "incidents" {
  depends_on = [
    aws_api_gateway_integration.get_incidents,
    aws_api_gateway_integration.post_incidents,
    aws_api_gateway_integration.get_incident,
    aws_api_gateway_integration.put_incident,
    aws_api_gateway_integration.delete_incident
  ]

  rest_api_id = aws_api_gateway_rest_api.incidents_api.id
  stage_name  = var.environment
}
