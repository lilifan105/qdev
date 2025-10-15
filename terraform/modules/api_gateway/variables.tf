variable "environment" {
  type = string
}

variable "lambda_function" {
  type = object({
    arn           = string
    function_name = string
    invoke_arn    = string
  })
}

variable "cognito_user_pool_arn" {
  description = "Cognito User Pool ARN for API Gateway Authorizer"
  type        = string
}
