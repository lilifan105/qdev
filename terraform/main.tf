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

module "lambda" {
  source = "./modules/lambda"
  
  environment         = var.environment
  dynamodb_table_name = module.dynamodb.table_name
  dynamodb_table_arn  = module.dynamodb.table_arn
  s3_bucket_name      = module.s3.bucket_name
  s3_bucket_arn       = module.s3.bucket_arn
}

module "api_gateway" {
  source = "./modules/api_gateway"
  
  environment = var.environment
  lambda_function = module.lambda.function
}

module "cloudwatch" {
  source = "./modules/cloudwatch"
  
  environment = var.environment
  lambda_function = module.lambda.function
}


