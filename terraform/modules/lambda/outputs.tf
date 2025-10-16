output "function" {
  value = {
    arn           = aws_lambda_function.incidents.arn
    function_name = aws_lambda_function.incidents.function_name
    invoke_arn    = aws_lambda_function.incidents.invoke_arn
  }
}

output "analytics_function" {
  value = {
    arn           = aws_lambda_function.analytics.arn
    function_name = aws_lambda_function.analytics.function_name
    invoke_arn    = aws_lambda_function.analytics.invoke_arn
  }
}

output "reminder_function" {
  value = {
    arn           = aws_lambda_function.reminder.arn
    function_name = aws_lambda_function.reminder.function_name
    invoke_arn    = aws_lambda_function.reminder.invoke_arn
  }
}

output "users_function" {
  value = {
    arn           = aws_lambda_function.users.arn
    function_name = aws_lambda_function.users.function_name
    invoke_arn    = aws_lambda_function.users.invoke_arn
  }
}

output "role_arn" {
  value = aws_iam_role.lambda_role.arn
}
