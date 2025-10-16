resource "aws_ses_email_identity" "noreply" {
  email = var.from_email
}

resource "aws_ses_configuration_set" "main" {
  name = "${var.environment}-incident-emails"
}
