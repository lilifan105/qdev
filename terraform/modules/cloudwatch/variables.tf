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
