terraform {
  required_version = ">= 1.0"
  
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}

module "dynamodb" {
  source = "./modules/dynamodb"
  
  environment = var.environment
  table_name  = var.dynamodb_table_name
}

module "s3" {
  source = "./modules/s3"
  
  environment     = var.environment
  account_id      = var.account_id
  allowed_origins = var.allowed_origins
}

module "cognito" {
  source = "./modules/cognito"
  
  environment = var.environment
}

module "lambda" {
  source = "./modules/lambda"
  
  environment         = var.environment
  dynamodb_table_name = module.dynamodb.table_name
  dynamodb_table_arn  = module.dynamodb.table_arn
  s3_bucket_name      = module.s3.bucket_name
  s3_bucket_arn       = module.s3.bucket_arn
  cognito_user_pool_id = module.cognito.user_pool_id
  ses_from_email      = var.ses_from_email
  frontend_url        = var.frontend_url
}

module "api_gateway" {
  source = "./modules/api_gateway"
  
  environment                = var.environment
  lambda_function            = module.lambda.function
  analytics_lambda_function  = module.lambda.analytics_function
  users_lambda_function      = module.lambda.users_function
  cognito_user_pool_arn      = module.cognito.user_pool_arn
}

module "cloudwatch" {
  source = "./modules/cloudwatch"
  
  environment = var.environment
  lambda_function = module.lambda.function
}

module "ses" {
  source = "./modules/ses"
  
  environment = var.environment
  from_email  = var.ses_from_email
}


