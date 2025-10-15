resource "aws_cognito_user_group" "admin" {
  name         = "Admin"
  user_pool_id = aws_cognito_user_pool.main.id
  description  = "管理者グループ - 全機能へのアクセス権限"
  precedence   = 1
}

resource "aws_cognito_user_group" "user" {
  name         = "User"
  user_pool_id = aws_cognito_user_pool.main.id
  description  = "一般ユーザーグループ - CRUD操作可能"
  precedence   = 2
}

resource "aws_cognito_user_group" "readonly" {
  name         = "ReadOnly"
  user_pool_id = aws_cognito_user_pool.main.id
  description  = "読み取り専用グループ - 閲覧のみ"
  precedence   = 3
}
