resource "null_resource" "prepare_lambda" {
  triggers = {
    code_hash = filemd5("${path.root}/../lambda/incidents/lambda_function.py")
  }

  provisioner "local-exec" {
    command = <<-EOT
      powershell -Command "
        New-Item -ItemType Directory -Force -Path '${path.root}/.terraform/lambda/incidents' | Out-Null;
        Copy-Item -Path '${path.root}/../lambda/incidents/*' -Destination '${path.root}/.terraform/lambda/incidents/' -Recurse -Force;
        Copy-Item -Path '${path.root}/../lambda/common' -Destination '${path.root}/.terraform/lambda/incidents/common' -Recurse -Force
      "
    EOT
  }
}

data "archive_file" "lambda_zip" {
  type        = "zip"
  source_dir  = "${path.root}/.terraform/lambda/incidents"
  output_path = "${path.root}/.terraform/lambda/incidents.zip"
  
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
      },
      {
        Effect = "Allow"
        Action = [
          "xray:PutTraceSegments",
          "xray:PutTelemetryRecords"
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
      TABLE_NAME = "${var.environment}-${var.dynamodb_table_name}"
      ENVIRONMENT = var.environment
      POWERTOOLS_SERVICE_NAME = "incidents"
      LOG_LEVEL = "INFO"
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
