resource "null_resource" "prepare_reminder_lambda" {
  triggers = {
    lambda_code = filemd5("${path.root}/../lambda/reminder/lambda_function.py")
    force_update = "2025-01-15-01"
  }

  provisioner "local-exec" {
    command = "powershell -Command \"Remove-Item -Path '${path.root}/.terraform/lambda/reminder' -Recurse -Force -ErrorAction SilentlyContinue; Remove-Item -Path '${path.root}/.terraform/lambda/reminder.zip' -Force -ErrorAction SilentlyContinue; New-Item -ItemType Directory -Force -Path '${path.root}/.terraform/lambda/reminder' | Out-Null; Copy-Item -Path '${path.root}/../lambda/reminder/*' -Destination '${path.root}/.terraform/lambda/reminder/' -Force\""
  }
}

data "archive_file" "reminder_zip" {
  type        = "zip"
  source_dir  = "${path.root}/.terraform/lambda/reminder"
  output_path = "${path.root}/.terraform/lambda/reminder.zip"
  excludes    = ["__pycache__", "*.pyc"]
  
  depends_on = [null_resource.prepare_reminder_lambda]
}

resource "aws_lambda_function" "reminder" {
  filename         = data.archive_file.reminder_zip.output_path
  function_name    = "${var.environment}-incident-reminder"
  role            = aws_iam_role.lambda_role.arn
  handler         = "lambda_function.lambda_handler"
  source_code_hash = data.archive_file.reminder_zip.output_base64sha256
  runtime         = "python3.11"
  timeout         = 60
  memory_size     = 256

  environment {
    variables = {
      TABLE_NAME = var.dynamodb_table_name
      HISTORY_TABLE_NAME = "${var.environment}-reminder-history"
      FROM_EMAIL = var.ses_from_email
      FRONTEND_URL = var.frontend_url
      ENVIRONMENT = var.environment
      LOG_LEVEL = "INFO"
    }
  }

  tracing_config {
    mode = "Active"
  }

  tags = {
    Environment = var.environment
    Name        = "${var.environment}-incident-reminder"
  }
  
  depends_on = [null_resource.prepare_reminder_lambda, data.archive_file.reminder_zip]
}

resource "aws_cloudwatch_event_rule" "reminder_schedule" {
  name                = "${var.environment}-incident-reminder-schedule"
  description         = "Daily reminder for incidents"
  schedule_expression = "cron(0 0 * * ? *)"
}

resource "aws_cloudwatch_event_target" "reminder_lambda" {
  rule      = aws_cloudwatch_event_rule.reminder_schedule.name
  target_id = "ReminderLambda"
  arn       = aws_lambda_function.reminder.arn
}

resource "aws_lambda_permission" "allow_eventbridge" {
  statement_id  = "AllowExecutionFromEventBridge"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.reminder.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.reminder_schedule.arn
}
