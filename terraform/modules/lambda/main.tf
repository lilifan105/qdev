locals {
  lambda_functions = toset(["incidents-list", "incidents-get", "incidents-create", "incidents-update", "incidents-delete"])
}

resource "null_resource" "prepare_lambda" {
  for_each = local.lambda_functions

  triggers = {
    code_hash = filemd5("${path.root}/../lambda/${each.key}/lambda_function.py")
  }

  provisioner "local-exec" {
    command = <<-EOT
      powershell -Command "
        New-Item -ItemType Directory -Force -Path '${path.root}/.terraform/lambda/${each.key}' | Out-Null;
        Copy-Item -Path '${path.root}/../lambda/${each.key}/*' -Destination '${path.root}/.terraform/lambda/${each.key}/' -Recurse -Force;
        Copy-Item -Path '${path.root}/../lambda/common' -Destination '${path.root}/.terraform/lambda/${each.key}/common' -Recurse -Force
      "
    EOT
  }
}

data "archive_file" "lambda_zip" {
  for_each = local.lambda_functions
  
  type        = "zip"
  source_dir  = "${path.root}/.terraform/lambda/${each.key}"
  output_path = "${path.root}/.terraform/lambda/${each.key}.zip"
  
  depends_on = [null_resource.prepare_lambda]
}

resource "aws_iam_role" "lambda_role" {
  name = "${var.environment}-incidents-lambda-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action = "sts:AssumeRole"
      Effect = "Allow"
      Principal = {
        Service = "lambda.amazonaws.com"
      }
    }]
  })
}

resource "aws_iam_role_policy" "lambda_policy" {
  name = "${var.environment}-incidents-lambda-policy"
  role = aws_iam_role.lambda_role.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "dynamodb:GetItem",
          "dynamodb:PutItem",
          "dynamodb:UpdateItem",
          "dynamodb:DeleteItem",
          "dynamodb:Scan"
        ]
        Resource = var.dynamodb_table_arn
      },
      {
        Effect = "Allow"
        Action = [
          "logs:CreateLogGroup",
          "logs:CreateLogStream",
          "logs:PutLogEvents"
        ]
        Resource = "arn:aws:logs:*:*:*"
      }
    ]
  })
}

resource "aws_lambda_function" "incidents" {
  for_each = local.lambda_functions
  
  filename         = data.archive_file.lambda_zip[each.key].output_path
  function_name    = "${var.environment}-${each.key}"
  role            = aws_iam_role.lambda_role.arn
  handler         = "lambda_function.lambda_handler"
  source_code_hash = data.archive_file.lambda_zip[each.key].output_base64sha256
  runtime         = "python3.11"
  timeout         = 30
  memory_size     = 128

  environment {
    variables = {
      TABLE_NAME = "${var.environment}-${var.dynamodb_table_name}"
      ENVIRONMENT = var.environment
    }
  }

  tags = {
    Environment = var.environment
    Name        = "${var.environment}-${each.key}"
  }
  
  depends_on = [null_resource.lambda_package]
}
