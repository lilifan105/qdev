data "archive_file" "lambda_zip" {
  for_each = toset(["incidents-list", "incidents-get", "incidents-create", "incidents-update", "incidents-delete"])
  
  type        = "zip"
  source_dir  = "${path.root}/../lambda/${each.key}"
  output_path = "${path.root}/.terraform/lambda/${each.key}.zip"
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
  for_each = toset(["incidents-list", "incidents-get", "incidents-create", "incidents-update", "incidents-delete"])
  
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
      TABLE_NAME = var.dynamodb_table_name
      ENVIRONMENT = var.environment
    }
  }

  tags = {
    Environment = var.environment
    Name        = "${var.environment}-${each.key}"
  }
}
