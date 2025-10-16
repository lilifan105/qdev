resource "aws_dynamodb_table" "reminder_history" {
  name           = "${var.environment}-reminder-history"
  billing_mode   = "PAY_PER_REQUEST"
  hash_key       = "incident_id"
  range_key      = "sent_at"

  attribute {
    name = "incident_id"
    type = "S"
  }

  attribute {
    name = "sent_at"
    type = "S"
  }

  ttl {
    attribute_name = "ttl"
    enabled        = true
  }

  tags = {
    Environment = var.environment
    Name        = "${var.environment}-reminder-history"
  }
}
