resource "null_resource" "prepare_analytics_lambda" {
  triggers = {
    lambda_code = filemd5("${path.root}/../lambda/analytics/lambda_function.py")
    validator = filemd5("${path.root}/../lambda/common/validator.py")
    response = filemd5("${path.root}/../lambda/common/response.py")
    logger = filemd5("${path.root}/../lambda/common/logger.py")
    auth = filemd5("${path.root}/../lambda/common/auth.py")
    authorization = filemd5("${path.root}/../lambda/common/authorization.py")
    force_update = "2025-01-16-01"
  }

  provisioner "local-exec" {
    command = "powershell -Command \"Remove-Item -Path '${path.root}/.terraform/lambda/analytics' -Recurse -Force -ErrorAction SilentlyContinue; Remove-Item -Path '${path.root}/.terraform/lambda/analytics.zip' -Force -ErrorAction SilentlyContinue; New-Item -ItemType Directory -Force -Path '${path.root}/.terraform/lambda/analytics' | Out-Null; Copy-Item -Path '${path.root}/../lambda/analytics/*' -Destination '${path.root}/.terraform/lambda/analytics/' -Force; Copy-Item -Path '${path.root}/../lambda/common' -Destination '${path.root}/.terraform/lambda/analytics/common' -Recurse -Force\""
  }
}

data "archive_file" "analytics_zip" {
  type        = "zip"
  source_dir  = "${path.root}/.terraform/lambda/analytics"
  output_path = "${path.root}/.terraform/lambda/analytics.zip"
  excludes    = ["__pycache__", "*.pyc"]
}

resource "aws_lambda_function" "analytics" {
  filename         = data.archive_file.analytics_zip.output_path
  function_name    = "${var.environment}-analytics"
  role            = aws_iam_role.lambda_role.arn
  handler         = "lambda_function.lambda_handler"
  source_code_hash = data.archive_file.analytics_zip.output_base64sha256
  runtime         = "python3.11"
  timeout         = 30
  memory_size     = 512
  layers          = [aws_lambda_layer_version.dependencies.arn]

  environment {
    variables = {
      TABLE_NAME = var.dynamodb_table_name
      ENVIRONMENT = var.environment
      LOG_LEVEL = "INFO"
      POWERTOOLS_SERVICE_NAME = "analytics"
    }
  }

  tracing_config {
    mode = "Active"
  }

  tags = {
    Environment = var.environment
    Name        = "${var.environment}-analytics"
  }
  
  depends_on = [null_resource.prepare_analytics_lambda, aws_lambda_layer_version.dependencies]
}
