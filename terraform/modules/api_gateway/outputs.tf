output "api_url" {
  value = aws_api_gateway_deployment.incidents.invoke_url
}

output "api_id" {
  value = aws_api_gateway_rest_api.incidents_api.id
}
