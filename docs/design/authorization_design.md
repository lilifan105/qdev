# 権限管理機能 基本設計書

## 1. ロール設計

### 1.1 ロール定義

本システムでは以下の3つのロールを定義します。

| ロール名 | 英語名 | 説明 |
|---------|--------|------|
| 管理者 | Admin | 全機能へのアクセス権限を持つ。ユーザー管理、分析機能も利用可能 |
| 一般ユーザー | User | インシデントのCRUD操作が可能。自分が作成したインシデントの編集・削除が可能 |
| 読み取り専用 | ReadOnly | インシデントの閲覧のみ可能。作成・編集・削除は不可 |

### 1.2 ロール実装方式

- **Cognito User Pool Groups**を使用してロールを管理
- ユーザーは必ず1つのグループに所属
- デフォルトロール: 一般ユーザー（User）

### 1.3 ロール割り当て

- 初期ユーザー登録時: 一般ユーザー（User）として登録
- 管理者による変更: AWS Console または 管理画面（将来実装）でグループ変更

---

## 2. 権限マトリクス

### 2.1 API操作権限

| 操作 | エンドポイント | Admin | User | ReadOnly |
|------|---------------|-------|------|----------|
| インシデント一覧取得 | GET /incidents | ○ | ○ | ○ |
| インシデント詳細取得 | GET /incidents/{id} | ○ | ○ | ○ |
| インシデント登録 | POST /incidents | ○ | ○ | × |
| インシデント更新 | PUT /incidents/{id} | ○ | ○※1 | × |
| インシデント削除 | DELETE /incidents/{id} | ○ | ○※1 | × |
| 画像アップロードURL取得 | POST /incidents/upload-url | ○ | ○ | × |
| インシデント検索 | GET /incidents/search | ○ | ○ | ○ |
| 分析データ取得 | GET /analytics/dashboard | ○ | × | × |

※1: 一般ユーザーは自分が作成したインシデントのみ更新・削除可能

### 2.2 画面操作権限

| 画面 | 操作 | Admin | User | ReadOnly |
|------|------|-------|------|----------|
| 一覧画面 | 閲覧 | ○ | ○ | ○ |
| 一覧画面 | 新規作成ボタン | ○ | ○ | × |
| 一覧画面 | 検索 | ○ | ○ | ○ |
| 詳細画面 | 閲覧 | ○ | ○ | ○ |
| 詳細画面 | 編集ボタン | ○ | ○※2 | × |
| 詳細画面 | 削除ボタン | ○ | ○※2 | × |
| 登録画面 | アクセス | ○ | ○ | × |
| 編集画面 | アクセス | ○ | ○※2 | × |
| 分析画面 | アクセス | ○ | × | × |

※2: 一般ユーザーは自分が作成したインシデントのみ

---

## 3. 権限チェックロジック

### 3.1 バックエンド権限チェック

#### 3.1.1 ロール取得
```python
def get_user_role(claims: Dict) -> str:
    """
    Cognitoクレームからユーザーロールを取得
    
    Args:
        claims: Cognitoクレーム情報
        
    Returns:
        ロール名（Admin/User/ReadOnly）
    """
    groups = claims.get('cognito:groups', [])
    
    if 'Admin' in groups:
        return 'Admin'
    elif 'ReadOnly' in groups:
        return 'ReadOnly'
    else:
        return 'User'  # デフォルト
```

#### 3.1.2 権限チェック関数
```python
def check_permission(role: str, operation: str) -> bool:
    """
    ロールと操作から権限をチェック
    
    Args:
        role: ユーザーロール
        operation: 操作名（read/create/update/delete/analytics）
        
    Returns:
        権限があればTrue
    """
    permissions = {
        'Admin': ['read', 'create', 'update', 'delete', 'analytics'],
        'User': ['read', 'create', 'update', 'delete'],
        'ReadOnly': ['read']
    }
    
    return operation in permissions.get(role, [])
```

#### 3.1.3 所有者チェック
```python
def is_owner(user_id: str, incident: Dict) -> bool:
    """
    インシデントの作成者かどうかをチェック
    
    Args:
        user_id: ユーザーID
        incident: インシデントデータ
        
    Returns:
        作成者であればTrue
    """
    return incident.get('created_by') == user_id
```

### 3.2 フロントエンド権限チェック

#### 3.2.1 ロール取得
```typescript
function getUserRole(user: User): Role {
  // IDトークンからグループ情報を取得
  const groups = user.groups || [];
  
  if (groups.includes('Admin')) {
    return 'Admin';
  } else if (groups.includes('ReadOnly')) {
    return 'ReadOnly';
  } else {
    return 'User';
  }
}
```

#### 3.2.2 UI制御
```typescript
// ボタン表示制御
const canCreate = role === 'Admin' || role === 'User';
const canEdit = role === 'Admin' || (role === 'User' && isOwner);
const canDelete = role === 'Admin' || (role === 'User' && isOwner);
const canViewAnalytics = role === 'Admin';
```

---

## 4. Cognito User Pool Groups設計

### 4.1 グループ定義

#### Admin グループ
```
グループ名: Admin
説明: 管理者グループ
優先度: 1（最高）
IAMロール: なし（API Gatewayで制御）
```

#### User グループ
```
グループ名: User
説明: 一般ユーザーグループ
優先度: 2
IAMロール: なし
```

#### ReadOnly グループ
```
グループ名: ReadOnly
説明: 読み取り専用グループ
優先度: 3
IAMロール: なし
```

### 4.2 Terraform設定
```hcl
resource "aws_cognito_user_group" "admin" {
  name         = "Admin"
  user_pool_id = aws_cognito_user_pool.main.id
  description  = "管理者グループ"
  precedence   = 1
}

resource "aws_cognito_user_group" "user" {
  name         = "User"
  user_pool_id = aws_cognito_user_pool.main.id
  description  = "一般ユーザーグループ"
  precedence   = 2
}

resource "aws_cognito_user_group" "readonly" {
  name         = "ReadOnly"
  user_pool_id = aws_cognito_user_pool.main.id
  description  = "読み取り専用グループ"
  precedence   = 3
}
```

---

## 5. API認可フロー

### 5.1 読み取り操作（GET）
```
1. API Gatewayで認証チェック（Cognito Authorizer）
2. Lambda関数でユーザー情報取得
3. ロールに関わらず全ユーザーに許可
4. データ返却
```

### 5.2 作成操作（POST）
```
1. API Gatewayで認証チェック
2. Lambda関数でユーザー情報取得
3. ロールを取得（Admin/User/ReadOnly）
4. ReadOnlyの場合は403エラー
5. Admin/Userの場合は処理続行
6. created_byにユーザーIDを設定
7. データ保存
```

### 5.3 更新・削除操作（PUT/DELETE）
```
1. API Gatewayで認証チェック
2. Lambda関数でユーザー情報取得
3. ロールを取得
4. ReadOnlyの場合は403エラー
5. 対象インシデントを取得
6. Adminの場合は処理続行
7. Userの場合は所有者チェック
   - 所有者でない場合は403エラー
   - 所有者の場合は処理続行
8. データ更新/削除
```

### 5.4 分析操作（GET /analytics）
```
1. API Gatewayで認証チェック
2. Lambda関数でユーザー情報取得
3. ロールを取得
4. Adminでない場合は403エラー
5. Adminの場合は処理続行
6. 分析データ返却
```

---

## 6. エラーレスポンス

### 6.1 権限不足エラー
```json
{
  "status": "error",
  "error": {
    "code": "FORBIDDEN",
    "message": "この操作を実行する権限がありません"
  }
}
```

### 6.2 所有者でないエラー
```json
{
  "status": "error",
  "error": {
    "code": "NOT_OWNER",
    "message": "このインシデントを編集する権限がありません"
  }
}
```

---

## 7. データモデル更新

### 7.1 既存フィールド
既に第三段階で追加済み:
- `created_by`: String (Cognito User ID)
- `updated_by`: String (Cognito User ID)

### 7.2 追加不要
権限情報はCognitoで管理するため、DynamoDBへの追加フィールドは不要

---

## 8. 画面遷移制御

### 8.1 ロール別アクセス可能画面

| 画面 | パス | Admin | User | ReadOnly |
|------|------|-------|------|----------|
| ログイン | /login | - | - | - |
| 一覧 | / | ○ | ○ | ○ |
| 詳細 | /incidents/{id} | ○ | ○ | ○ |
| 登録 | /incidents/new | ○ | ○ | × |
| 編集 | /incidents/{id}/edit | ○ | ○※ | × |
| 分析 | /analytics | ○ | × | × |

※一般ユーザーは自分が作成したインシデントのみ

### 8.2 リダイレクト制御
- ReadOnlyユーザーが登録画面にアクセス → 一覧画面へリダイレクト
- 一般ユーザーが分析画面にアクセス → 一覧画面へリダイレクト
- 一般ユーザーが他人のインシデント編集画面にアクセス → 詳細画面へリダイレクト

---

## 9. UI表示制御

### 9.1 ボタン表示制御

#### 一覧画面
```typescript
// 新規作成ボタン
{(role === 'Admin' || role === 'User') && (
  <button onClick={handleCreate}>新規作成</button>
)}
```

#### 詳細画面
```typescript
// 編集ボタン
{(role === 'Admin' || (role === 'User' && isOwner)) && (
  <button onClick={handleEdit}>編集</button>
)}

// 削除ボタン
{(role === 'Admin' || (role === 'User' && isOwner)) && (
  <button onClick={handleDelete}>削除</button>
)}
```

#### ヘッダーメニュー
```typescript
// 分析メニュー
{role === 'Admin' && (
  <Link to="/analytics">分析</Link>
)}
```

### 9.2 読み取り専用表示
ReadOnlyユーザーには、画面上部に以下のメッセージを表示:
```
ℹ️ 読み取り専用モードです。インシデントの作成・編集はできません。
```

---

## 10. セキュリティ考慮事項

### 10.1 多層防御
- フロントエンド: UI制御（ユーザビリティ向上）
- API Gateway: 認証チェック
- Lambda: 認可チェック（権限・所有者確認）

### 10.2 権限昇格防止
- ユーザーは自分のロールを変更できない
- ロール変更はAWS Consoleまたは管理画面（将来実装）のみ

### 10.3 監査ログ
全ての権限チェック結果をCloudWatch Logsに記録:
```python
logger.info(f"Permission check: user={user_id}, role={role}, operation={operation}, result={allowed}")
```

---

## 11. テスト方針

### 11.1 単体テスト
- ロール取得関数のテスト
- 権限チェック関数のテスト
- 所有者チェック関数のテスト

### 11.2 結合テスト
- 各ロールでのAPI呼び出しテスト
- 権限違反時のエラーレスポンステスト
- 所有者でない場合の更新・削除テスト

### 11.3 E2Eテスト
- 各ロールでのログイン〜操作テスト
- UI制御の確認（ボタン表示/非表示）
- リダイレクト動作の確認

---

## 12. 運用考慮事項

### 12.1 初期ユーザー設定
システム導入時に最初の管理者ユーザーを手動で作成:
```bash
# Cognito User Pool にユーザー作成
aws cognito-idp admin-create-user \
  --user-pool-id <pool-id> \
  --username admin@example.com \
  --user-attributes Name=email,Value=admin@example.com Name=name,Value=管理者

# Adminグループに追加
aws cognito-idp admin-add-user-to-group \
  --user-pool-id <pool-id> \
  --username admin@example.com \
  --group-name Admin
```

### 12.2 ロール変更
AWS Consoleまたは以下のコマンドでロール変更:
```bash
# グループから削除
aws cognito-idp admin-remove-user-from-group \
  --user-pool-id <pool-id> \
  --username user@example.com \
  --group-name User

# 新しいグループに追加
aws cognito-idp admin-add-user-to-group \
  --user-pool-id <pool-id> \
  --username user@example.com \
  --group-name ReadOnly
```

### 12.3 監視
- 権限エラー（403）の発生頻度を監視
- 異常なアクセスパターンの検知

---

## 13. 今後の拡張

### 13.1 管理画面
- ユーザー一覧表示
- ロール変更機能
- ユーザー無効化機能

### 13.2 カスタムロール
- プロジェクト単位の権限管理
- より細かい権限設定（フィールド単位など）

### 13.3 監査ログ画面
- 操作履歴の表示
- 権限変更履歴の表示

---

## 14. 実装優先順位

### Phase 1: 基本権限機能
1. Cognitoグループ作成
2. Lambda関数に権限チェック追加
3. 基本的なエラーハンドリング

### Phase 2: 所有者チェック
1. 一般ユーザーの所有者チェック実装
2. エラーメッセージ改善

### Phase 3: UI制御
1. フロントエンドでロール取得
2. ボタン表示制御
3. リダイレクト制御
4. 読み取り専用メッセージ表示

### Phase 4: 分析機能権限
1. 分析APIに管理者チェック追加
2. 分析画面のアクセス制御

---

## 15. コスト影響

### 15.1 追加コスト
- Cognito User Pool Groups: 無料
- Lambda実行時間の微増: ほぼ影響なし（権限チェックは数ms）

### 15.2 コスト最適化
- 権限情報をキャッシュ（メモリ内）
- API Gateway Authorizerのキャッシュ活用（既存設定）
