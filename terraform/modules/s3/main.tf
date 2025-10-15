resource "aws_s3_bucket" "incident_images" {
  bucket = "${var.environment}-incident-images-${var.account_id}"

  tags = {
    Name        = "${var.environment}-incident-images"
    Environment = var.environment
  }
}

resource "aws_s3_bucket_versioning" "incident_images" {
  bucket = aws_s3_bucket.incident_images.id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "incident_images" {
  bucket = aws_s3_bucket.incident_images.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_public_access_block" "incident_images" {
  bucket = aws_s3_bucket.incident_images.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_cors_configuration" "incident_images" {
  bucket = aws_s3_bucket.incident_images.id

  cors_rule {
    allowed_headers = ["*"]
    allowed_methods = ["PUT", "GET"]
    allowed_origins = var.allowed_origins
    expose_headers  = ["ETag"]
    max_age_seconds = 3000
  }
}

resource "aws_s3_bucket_lifecycle_configuration" "incident_images" {
  bucket = aws_s3_bucket.incident_images.id

  rule {
    id     = "archive-old-images"
    status = "Enabled"

    filter {
      prefix = "images/"
    }

    transition {
      days          = 90
      storage_class = "GLACIER"
    }

    expiration {
      days = 365
    }
  }
}
