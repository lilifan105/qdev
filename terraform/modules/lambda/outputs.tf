output "function" {
  value = {
    arn           = aws_lambda_function.incidents.arn
    function_name = aws_lambda_function.incidents.function_name
    invoke_arn    = aws_lambda_function.incidents.invoke_arn
  }
}
