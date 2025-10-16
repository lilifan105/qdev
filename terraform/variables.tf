variable "aws_region" {
  description = "AWS region"
  type        = string
  default     = "ap-northeast-1"
}

variable "environment" {
  description = "Environment (dev/prod)"
  type        = string
}

variable "dynamodb_table_name" {
  description = "DynamoDB table name"
  type        = string
  default     = "incidents"
}

variable "account_id" {
  description = "AWS Account ID"
  type        = string
  default     = "340084826803"
}

variable "allowed_origins" {
  description = "Allowed origins for CORS"
  type        = list(string)
  default     = ["http://localhost:3000"]
}

variable "ses_from_email" {
  description = "SES From Email Address"
  type        = string
  default     = "noreply@example.com"
}

variable "frontend_url" {
  description = "Frontend URL"
  type        = string
  default     = "http://localhost:3000"
}
