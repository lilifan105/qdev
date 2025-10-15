output "user_pool_id" {
  description = "Cognito User Pool ID"
  value       = aws_cognito_user_pool.main.id
}

output "user_pool_arn" {
  description = "Cognito User Pool ARN"
  value       = aws_cognito_user_pool.main.arn
}

output "user_pool_endpoint" {
  description = "Cognito User Pool endpoint"
  value       = aws_cognito_user_pool.main.endpoint
}

output "client_id" {
  description = "Cognito User Pool Client ID"
  value       = aws_cognito_user_pool_client.web.id
}

output "user_group_names" {
  description = "Cognito User Group names"
  value = {
    admin    = aws_cognito_user_group.admin.name
    user     = aws_cognito_user_group.user.name
    readonly = aws_cognito_user_group.readonly.name
  }
}
