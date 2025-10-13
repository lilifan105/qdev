resource "null_resource" "prepare_layer" {
  triggers = {
    requirements = filemd5("${path.root}/../lambda/incidents/requirements.txt")
  }

  provisioner "local-exec" {
    command = <<-EOT
      powershell -Command "
        New-Item -ItemType Directory -Force -Path '${path.root}/.terraform/layer/python' | Out-Null;
        pip install -r '${path.root}/../lambda/incidents/requirements.txt' -t '${path.root}/.terraform/layer/python' --upgrade
      "
    EOT
  }
}

data "archive_file" "layer_zip" {
  type        = "zip"
  source_dir  = "${path.root}/.terraform/layer"
  output_path = "${path.root}/.terraform/layer.zip"
  
  depends_on = [null_resource.prepare_layer]
}

resource "aws_lambda_layer_version" "dependencies" {
  filename            = data.archive_file.layer_zip.output_path
  layer_name          = "${var.environment}-incidents-dependencies"
  compatible_runtimes = ["python3.11"]
  source_code_hash    = data.archive_file.layer_zip.output_base64sha256

  depends_on = [null_resource.prepare_layer]
}
