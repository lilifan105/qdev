output "api_url" {
  value = aws_api_gateway_stage.incidents.invoke_url
}

output "authorizer_id" {
  description = "Cognito Authorizer ID"
  value       = aws_api_gateway_authorizer.cognito.id
}

output "api_id" {
  value = aws_api_gateway_rest_api.incidents_api.id
}
