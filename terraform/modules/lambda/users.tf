resource "null_resource" "prepare_users_lambda" {
  triggers = {
    lambda_code = filemd5("${path.root}/../lambda/users/lambda_function.py")
    force_update = "2025-01-15-01"
  }

  provisioner "local-exec" {
    command = "powershell -Command \"Remove-Item -Path '${path.root}/.terraform/lambda/users' -Recurse -Force -ErrorAction SilentlyContinue; Remove-Item -Path '${path.root}/.terraform/lambda/users.zip' -Force -ErrorAction SilentlyContinue; New-Item -ItemType Directory -Force -Path '${path.root}/.terraform/lambda/users' | Out-Null; Copy-Item -Path '${path.root}/../lambda/users/*' -Destination '${path.root}/.terraform/lambda/users/' -Force\""
  }
}

data "archive_file" "users_zip" {
  type        = "zip"
  source_dir  = "${path.root}/.terraform/lambda/users"
  output_path = "${path.root}/.terraform/lambda/users.zip"
  excludes    = ["__pycache__", "*.pyc"]
  
  depends_on = [null_resource.prepare_users_lambda]
}

resource "aws_lambda_function" "users" {
  filename         = data.archive_file.users_zip.output_path
  function_name    = "${var.environment}-users"
  role            = aws_iam_role.lambda_role.arn
  handler         = "lambda_function.lambda_handler"
  source_code_hash = data.archive_file.users_zip.output_base64sha256
  runtime         = "python3.11"
  timeout         = 10
  memory_size     = 256
  layers          = [aws_lambda_layer_version.dependencies.arn]

  environment {
    variables = {
      COGNITO_USER_POOL_ID = var.cognito_user_pool_id
      ENVIRONMENT = var.environment
      LOG_LEVEL = "INFO"
    }
  }

  tags = {
    Environment = var.environment
    Name        = "${var.environment}-users"
  }
  
  depends_on = [null_resource.prepare_users_lambda, data.archive_file.users_zip, aws_lambda_layer_version.dependencies]
}
