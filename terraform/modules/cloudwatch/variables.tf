variable "environment" {
  type = string
}

variable "lambda_functions" {
  type = map(object({
    arn           = string
    function_name = string
    invoke_arn    = string
  }))
}
