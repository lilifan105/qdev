output "table_name" {
  value = aws_dynamodb_table.incidents.name
}

output "table_arn" {
  value = aws_dynamodb_table.incidents.arn
}

output "reminder_history_table_name" {
  value = aws_dynamodb_table.reminder_history.name
}

output "reminder_history_table_arn" {
  value = aws_dynamodb_table.reminder_history.arn
}
