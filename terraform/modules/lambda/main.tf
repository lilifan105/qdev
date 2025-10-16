resource "null_resource" "prepare_lambda" {
  triggers = {
    lambda_code = filemd5("${path.root}/../lambda/incidents/lambda_function.py")
    validator = filemd5("${path.root}/../lambda/common/validator.py")
    response = filemd5("${path.root}/../lambda/common/response.py")
    logger = filemd5("${path.root}/../lambda/common/logger.py")
    auth = filemd5("${path.root}/../lambda/common/auth.py")
    force_update = "2025-01-15-03"
  }

  provisioner "local-exec" {
    command = "powershell -Command \"Remove-Item -Path '${path.root}/.terraform/lambda/incidents' -Recurse -Force -ErrorAction SilentlyContinue; Remove-Item -Path '${path.root}/.terraform/lambda/incidents.zip' -Force -ErrorAction SilentlyContinue; New-Item -ItemType Directory -Force -Path '${path.root}/.terraform/lambda/incidents' | Out-Null; Copy-Item -Path '${path.root}/../lambda/incidents/*' -Destination '${path.root}/.terraform/lambda/incidents/' -Force; Copy-Item -Path '${path.root}/../lambda/common' -Destination '${path.root}/.terraform/lambda/incidents/common' -Recurse -Force\""
  }
}

data "archive_file" "lambda_zip" {
  type        = "zip"
  source_dir  = "${path.root}/.terraform/lambda/incidents"
  output_path = "${path.root}/.terraform/lambda/incidents.zip"
  excludes    = ["__pycache__", "*.pyc"]
  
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
          "dynamodb:Scan",
          "dynamodb:Query"
        ]
        Resource = "*"
      },
      {
        Effect = "Allow"
        Action = [
          "cognito-idp:ListUsers",
          "cognito-idp:AdminGetUser"
        ]
        Resource = "*"
      },
      {
        Effect = "Allow"
        Action = [
          "logs:CreateLogGroup",
          "logs:CreateLogStream",
          "logs:PutLogEvents"
        ]
        Resource = "arn:aws:logs:*:*:*"
      },
      {
        Effect = "Allow"
        Action = [
          "xray:PutTraceSegments",
          "xray:PutTelemetryRecords"
        ]
        Resource = "*"
      },
      {
        Effect = "Allow"
        Action = [
          "s3:PutObject",
          "s3:GetObject",
          "s3:DeleteObject"
        ]
        Resource = "${var.s3_bucket_arn}/*"
      },
      {
        Effect = "Allow"
        Action = [
          "ses:SendEmail",
          "ses:SendRawEmail"
        ]
        Resource = "*"
      }
    ]
  })
}

resource "aws_lambda_function" "incidents" {
  filename         = data.archive_file.lambda_zip.output_path
  function_name    = "${var.environment}-incidents"
  role            = aws_iam_role.lambda_role.arn
  handler         = "lambda_function.lambda_handler"
  source_code_hash = data.archive_file.lambda_zip.output_base64sha256
  runtime         = "python3.11"
  timeout         = 30
  memory_size     = 256
  layers          = [aws_lambda_layer_version.dependencies.arn]

  environment {
    variables = {
      TABLE_NAME = var.dynamodb_table_name
      BUCKET_NAME = var.s3_bucket_name
      ENVIRONMENT = var.environment
      POWERTOOLS_SERVICE_NAME = "incidents"
      LOG_LEVEL = "INFO"
      REGION = "ap-northeast-1"
      ALLOWED_EXTENSIONS = "jpg,jpeg,png,gif"
      MAX_FILE_SIZE = "5242880"
      PRESIGNED_URL_EXPIRATION = "300"
      COGNITO_USER_POOL_ID = var.cognito_user_pool_id
    }
  }

  tracing_config {
    mode = "Active"
  }

  tags = {
    Environment = var.environment
    Name        = "${var.environment}-incidents"
  }
  
  depends_on = [null_resource.prepare_lambda, aws_lambda_layer_version.dependencies]
}
