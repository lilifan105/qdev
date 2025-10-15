# 権限管理機能 詳細設計書

## 1. Cognitoグループ詳細設計

### 1.1 Terraform実装

```hcl
# terraform/modules/cognito/groups.tf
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
```

### 1.2 出力値追加

```hcl
# terraform/modules/cognito/outputs.tf に追加
output "user_group_names" {
  value = {
    admin    = aws_cognito_user_group.admin.name
    user     = aws_cognito_user_group.user.name
    readonly = aws_cognito_user_group.readonly.name
  }
}
```

---

## 2. API認可ロジック詳細設計

### 2.1 権限チェックモジュール

```python
# lambda/common/authorization.py
"""権限管理モジュール"""
from typing import Dict, List, Optional
from enum import Enum

class Role(Enum):
    """ロール定義"""
    ADMIN = "Admin"
    USER = "User"
    READONLY = "ReadOnly"

class Permission(Enum):
    """権限定義"""
    READ = "read"
    CREATE = "create"
    UPDATE = "update"
    DELETE = "delete"
    ANALYTICS = "analytics"

# ロール別権限マッピング
ROLE_PERMISSIONS = {
    Role.ADMIN: [
        Permission.READ,
        Permission.CREATE,
        Permission.UPDATE,
        Permission.DELETE,
        Permission.ANALYTICS
    ],
    Role.USER: [
        Permission.READ,
        Permission.CREATE,
        Permission.UPDATE,
        Permission.DELETE
    ],
    Role.READONLY: [
        Permission.READ
    ]
}

def get_user_role(claims: Dict) -> Role:
    """
    Cognitoクレームからユーザーロールを取得
    
    Args:
        claims: Cognitoクレーム情報
        
    Returns:
        ロール（デフォルト: User）
    """
    groups = claims.get('cognito:groups', [])
    
    if Role.ADMIN.value in groups:
        return Role.ADMIN
    elif Role.READONLY.value in groups:
        return Role.READONLY
    else:
        return Role.USER

def has_permission(role: Role, permission: Permission) -> bool:
    """
    ロールが指定された権限を持つかチェック
    
    Args:
        role: ユーザーロール
        permission: チェックする権限
        
    Returns:
        権限があればTrue
    """
    return permission in ROLE_PERMISSIONS.get(role, [])

def check_permission(role: Role, permission: Permission) -> None:
    """
    権限チェック（権限がない場合は例外を発生）
    
    Args:
        role: ユーザーロール
        permission: チェックする権限
        
    Raises:
        PermissionError: 権限がない場合
    """
    if not has_permission(role, permission):
        raise PermissionError(f"Role {role.value} does not have {permission.value} permission")

def is_owner(user_id: str, resource: Dict) -> bool:
    """
    リソースの所有者かどうかをチェック
    
    Args:
        user_id: ユーザーID
        resource: リソースデータ（created_byフィールドを持つ）
        
    Returns:
        所有者であればTrue
    """
    return resource.get('created_by') == user_id

def check_owner_or_admin(role: Role, user_id: str, resource: Dict) -> None:
    """
    管理者または所有者かチェック（それ以外は例外を発生）
    
    Args:
        role: ユーザーロール
        user_id: ユーザーID
        resource: リソースデータ
        
    Raises:
        PermissionError: 管理者でも所有者でもない場合
    """
    if role == Role.ADMIN:
        return
    
    if not is_owner(user_id, resource):
        raise PermissionError("You can only modify your own incidents")
```

### 2.2 Lambda関数での使用例

#### 2.2.1 インシデント一覧取得（GET /incidents）
```python
from common.auth import AuthContext
from common.authorization import get_user_role, Permission, check_permission

def lambda_handler(event, context):
    auth = AuthContext(event)
    role = get_user_role(auth.claims)
    
    # 読み取り権限チェック（全ロールOK）
    check_permission(role, Permission.READ)
    
    # 一覧取得処理
    incidents = get_incidents()
    return success_response(incidents)
```

#### 2.2.2 インシデント登録（POST /incidents）
```python
def lambda_handler(event, context):
    auth = AuthContext(event)
    role = get_user_role(auth.claims)
    
    # 作成権限チェック（ReadOnlyはNG）
    check_permission(role, Permission.CREATE)
    
    # インシデント作成
    incident_data = json.loads(event['body'])
    incident_data['created_by'] = auth.user_id
    incident_data['created_by_email'] = auth.email
    
    incident = create_incident(incident_data)
    return success_response(incident)
```

#### 2.2.3 インシデント更新（PUT /incidents/{id}）
```python
def lambda_handler(event, context):
    auth = AuthContext(event)
    role = get_user_role(auth.claims)
    
    # 更新権限チェック
    check_permission(role, Permission.UPDATE)
    
    # 既存インシデント取得
    incident_id = event['pathParameters']['id']
    incident = get_incident(incident_id)
    
    if not incident:
        return error_response(404, 'INCIDENT_NOT_FOUND', 'インシデントが見つかりません')
    
    # 所有者または管理者チェック
    check_owner_or_admin(role, auth.user_id, incident)
    
    # 更新処理
    update_data = json.loads(event['body'])
    update_data['updated_by'] = auth.user_id
    
    updated = update_incident(incident_id, update_data)
    return success_response(updated)
```

#### 2.2.4 インシデント削除（DELETE /incidents/{id}）
```python
def lambda_handler(event, context):
    auth = AuthContext(event)
    role = get_user_role(auth.claims)
    
    # 削除権限チェック
    check_permission(role, Permission.DELETE)
    
    # 既存インシデント取得
    incident_id = event['pathParameters']['id']
    incident = get_incident(incident_id)
    
    if not incident:
        return error_response(404, 'INCIDENT_NOT_FOUND', 'インシデントが見つかりません')
    
    # 所有者または管理者チェック
    check_owner_or_admin(role, auth.user_id, incident)
    
    # 削除処理
    delete_incident(incident_id)
    return success_response({'message': 'インシデントを削除しました'})
```

#### 2.2.5 分析データ取得（GET /analytics/dashboard）
```python
def lambda_handler(event, context):
    auth = AuthContext(event)
    role = get_user_role(auth.claims)
    
    # 分析権限チェック（Adminのみ）
    check_permission(role, Permission.ANALYTICS)
    
    # 分析データ取得
    analytics = get_analytics_data()
    return success_response(analytics)
```

### 2.3 エラーハンドリング

```python
# lambda/common/response.py に追加
def handle_permission_error(error: PermissionError) -> dict:
    """権限エラーのレスポンス生成"""
    return {
        'statusCode': 403,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
        },
        'body': json.dumps({
            'status': 'error',
            'error': {
                'code': 'FORBIDDEN',
                'message': str(error)
            }
        }, ensure_ascii=False)
    }

# Lambda関数での使用
try:
    # 権限チェック処理
    check_permission(role, Permission.UPDATE)
except PermissionError as e:
    return handle_permission_error(e)
```

---

## 3. フロントエンドUI制御詳細設計

### 3.1 ロール管理コンテキスト

```typescript
// src/contexts/AuthContext.tsx に追加
export type Role = 'Admin' | 'User' | 'ReadOnly';

interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
}

// IDトークンからロールを取得
function getRoleFromToken(idToken: string): Role {
  const payload = JSON.parse(atob(idToken.split('.')[1]));
  const groups = payload['cognito:groups'] || [];
  
  if (groups.includes('Admin')) {
    return 'Admin';
  } else if (groups.includes('ReadOnly')) {
    return 'ReadOnly';
  } else {
    return 'User';
  }
}

// AuthProvider内でロールを設定
const login = async (email: string, password: string) => {
  // ... 認証処理 ...
  
  const role = getRoleFromToken(tokens.idToken);
  setUser({
    id: payload.sub,
    email: payload.email,
    name: payload.name || '',
    role: role
  });
};
```

### 3.2 権限チェックフック

```typescript
// src/hooks/usePermission.ts
import { useAuth } from '../contexts/AuthContext';

export type Permission = 'read' | 'create' | 'update' | 'delete' | 'analytics';

const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  Admin: ['read', 'create', 'update', 'delete', 'analytics'],
  User: ['read', 'create', 'update', 'delete'],
  ReadOnly: ['read']
};

export function usePermission() {
  const { user } = useAuth();
  
  const hasPermission = (permission: Permission): boolean => {
    if (!user) return false;
    return ROLE_PERMISSIONS[user.role]?.includes(permission) || false;
  };
  
  const canCreate = hasPermission('create');
  const canUpdate = hasPermission('update');
  const canDelete = hasPermission('delete');
  const canViewAnalytics = hasPermission('analytics');
  
  return {
    hasPermission,
    canCreate,
    canUpdate,
    canDelete,
    canViewAnalytics
  };
}
```

### 3.3 所有者チェックフック

```typescript
// src/hooks/useOwnership.ts
import { useAuth } from '../contexts/AuthContext';
import { Incident } from '../types/incident';

export function useOwnership() {
  const { user } = useAuth();
  
  const isOwner = (incident: Incident): boolean => {
    if (!user || !incident) return false;
    return incident.created_by === user.id;
  };
  
  const canEdit = (incident: Incident): boolean => {
    if (!user) return false;
    if (user.role === 'Admin') return true;
    if (user.role === 'User') return isOwner(incident);
    return false;
  };
  
  const canDelete = (incident: Incident): boolean => {
    return canEdit(incident);
  };
  
  return {
    isOwner,
    canEdit,
    canDelete
  };
}
```

### 3.4 画面別UI制御

#### 3.4.1 一覧画面（IncidentList.tsx）
```typescript
import { usePermission } from '../hooks/usePermission';

function IncidentList() {
  const { canCreate } = usePermission();
  
  return (
    <div>
      <h1>インシデント一覧</h1>
      
      {canCreate && (
        <button onClick={() => navigate('/incidents/new')}>
          新規作成
        </button>
      )}
      
      {/* インシデント一覧表示 */}
    </div>
  );
}
```

#### 3.4.2 詳細画面（IncidentDetail.tsx）
```typescript
import { usePermission } from '../hooks/usePermission';
import { useOwnership } from '../hooks/useOwnership';

function IncidentDetail() {
  const { incident } = useIncident();
  const { canEdit, canDelete } = useOwnership();
  
  const showEditButton = incident && canEdit(incident);
  const showDeleteButton = incident && canDelete(incident);
  
  return (
    <div>
      {/* インシデント詳細表示 */}
      
      <div className="actions">
        {showEditButton && (
          <button onClick={handleEdit}>編集</button>
        )}
        {showDeleteButton && (
          <button onClick={handleDelete}>削除</button>
        )}
      </div>
    </div>
  );
}
```

#### 3.4.3 ヘッダーメニュー（Header.tsx）
```typescript
import { usePermission } from '../hooks/usePermission';

function Header() {
  const { canViewAnalytics } = usePermission();
  
  return (
    <header>
      <nav>
        <Link to="/">一覧</Link>
        {canViewAnalytics && (
          <Link to="/analytics">分析</Link>
        )}
      </nav>
    </header>
  );
}
```

### 3.5 ルート保護

```typescript
// src/components/PermissionRoute.tsx
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Permission } from '../hooks/usePermission';

interface PermissionRouteProps {
  children: React.ReactNode;
  requiredPermission: Permission;
}

function PermissionRoute({ children, requiredPermission }: PermissionRouteProps) {
  const { user } = useAuth();
  const { hasPermission } = usePermission();
  
  if (!user) {
    return <Navigate to="/login" />;
  }
  
  if (!hasPermission(requiredPermission)) {
    return <Navigate to="/" />;
  }
  
  return <>{children}</>;
}

// App.tsx での使用
<Route
  path="/incidents/new"
  element={
    <PermissionRoute requiredPermission="create">
      <IncidentCreate />
    </PermissionRoute>
  }
/>

<Route
  path="/analytics"
  element={
    <PermissionRoute requiredPermission="analytics">
      <Analytics />
    </PermissionRoute>
  }
/>
```

### 3.6 読み取り専用メッセージ

```typescript
// src/components/ReadOnlyBanner.tsx
import { useAuth } from '../contexts/AuthContext';

function ReadOnlyBanner() {
  const { user } = useAuth();
  
  if (user?.role !== 'ReadOnly') {
    return null;
  }
  
  return (
    <div className="bg-blue-100 border-l-4 border-blue-500 text-blue-700 p-4 mb-4">
      <p className="flex items-center">
        <span className="mr-2">ℹ️</span>
        読み取り専用モードです。インシデントの作成・編集はできません。
      </p>
    </div>
  );
}

// 各画面で使用
function IncidentList() {
  return (
    <div>
      <ReadOnlyBanner />
      {/* ... */}
    </div>
  );
}
```

---

## 4. API仕様更新

### 4.1 レスポンスにロール情報追加

```json
// GET /incidents/{id} のレスポンス例
{
  "status": "success",
  "data": {
    "incident_id": "xxx",
    "title": "...",
    "created_by": "user-123",
    "created_by_email": "user@example.com",
    "created_by_name": "山田太郎",
    "permissions": {
      "can_edit": true,
      "can_delete": true
    }
  }
}
```

### 4.2 権限エラーレスポンス

```json
// 403 Forbidden
{
  "status": "error",
  "error": {
    "code": "FORBIDDEN",
    "message": "この操作を実行する権限がありません"
  }
}

// 403 Not Owner
{
  "status": "error",
  "error": {
    "code": "NOT_OWNER",
    "message": "このインシデントを編集する権限がありません"
  }
}
```

---

## 5. ログ設計更新

### 5.1 権限チェックログ

```python
# lambda/common/logger.py に追加
def log_permission_check(logger, user_id: str, role: str, permission: str, allowed: bool, resource_id: str = None):
    """権限チェックログを出力"""
    log_data = {
        'event_type': 'PERMISSION_CHECK',
        'user_id': user_id,
        'role': role,
        'permission': permission,
        'allowed': allowed,
        'resource_id': resource_id,
        'timestamp': datetime.utcnow().isoformat()
    }
    logger.info(f"PERMISSION: {json.dumps(log_data)}")
```

### 5.2 使用例

```python
from common.logger import get_logger, log_permission_check

logger = get_logger(__name__)

def lambda_handler(event, context):
    auth = AuthContext(event)
    role = get_user_role(auth.claims)
    
    try:
        check_permission(role, Permission.UPDATE)
        log_permission_check(logger, auth.user_id, role.value, 'update', True, incident_id)
    except PermissionError:
        log_permission_check(logger, auth.user_id, role.value, 'update', False, incident_id)
        raise
```

---

## 6. テスト設計

### 6.1 バックエンド単体テスト

```python
# lambda/tests/test_authorization.py
import pytest
from common.authorization import (
    get_user_role, has_permission, check_permission,
    is_owner, check_owner_or_admin,
    Role, Permission
)

def test_get_user_role_admin():
    claims = {'cognito:groups': ['Admin']}
    assert get_user_role(claims) == Role.ADMIN

def test_get_user_role_user():
    claims = {'cognito:groups': ['User']}
    assert get_user_role(claims) == Role.USER

def test_get_user_role_readonly():
    claims = {'cognito:groups': ['ReadOnly']}
    assert get_user_role(claims) == Role.READONLY

def test_get_user_role_default():
    claims = {}
    assert get_user_role(claims) == Role.USER

def test_has_permission_admin():
    assert has_permission(Role.ADMIN, Permission.READ) == True
    assert has_permission(Role.ADMIN, Permission.CREATE) == True
    assert has_permission(Role.ADMIN, Permission.ANALYTICS) == True

def test_has_permission_user():
    assert has_permission(Role.USER, Permission.READ) == True
    assert has_permission(Role.USER, Permission.CREATE) == True
    assert has_permission(Role.USER, Permission.ANALYTICS) == False

def test_has_permission_readonly():
    assert has_permission(Role.READONLY, Permission.READ) == True
    assert has_permission(Role.READONLY, Permission.CREATE) == False

def test_check_permission_success():
    check_permission(Role.ADMIN, Permission.CREATE)  # 例外が発生しない

def test_check_permission_failure():
    with pytest.raises(PermissionError):
        check_permission(Role.READONLY, Permission.CREATE)

def test_is_owner_true():
    resource = {'created_by': 'user-123'}
    assert is_owner('user-123', resource) == True

def test_is_owner_false():
    resource = {'created_by': 'user-123'}
    assert is_owner('user-456', resource) == False

def test_check_owner_or_admin_as_admin():
    resource = {'created_by': 'user-123'}
    check_owner_or_admin(Role.ADMIN, 'user-456', resource)  # 例外なし

def test_check_owner_or_admin_as_owner():
    resource = {'created_by': 'user-123'}
    check_owner_or_admin(Role.USER, 'user-123', resource)  # 例外なし

def test_check_owner_or_admin_failure():
    resource = {'created_by': 'user-123'}
    with pytest.raises(PermissionError):
        check_owner_or_admin(Role.USER, 'user-456', resource)
```

### 6.2 フロントエンド単体テスト

```typescript
// src/hooks/__tests__/usePermission.test.ts
import { renderHook } from '@testing-library/react';
import { usePermission } from '../usePermission';
import { AuthProvider } from '../../contexts/AuthContext';

describe('usePermission', () => {
  test('Admin has all permissions', () => {
    const wrapper = ({ children }) => (
      <AuthProvider value={{ user: { role: 'Admin' } }}>
        {children}
      </AuthProvider>
    );
    
    const { result } = renderHook(() => usePermission(), { wrapper });
    
    expect(result.current.canCreate).toBe(true);
    expect(result.current.canUpdate).toBe(true);
    expect(result.current.canDelete).toBe(true);
    expect(result.current.canViewAnalytics).toBe(true);
  });
  
  test('ReadOnly has only read permission', () => {
    const wrapper = ({ children }) => (
      <AuthProvider value={{ user: { role: 'ReadOnly' } }}>
        {children}
      </AuthProvider>
    );
    
    const { result } = renderHook(() => usePermission(), { wrapper });
    
    expect(result.current.canCreate).toBe(false);
    expect(result.current.canUpdate).toBe(false);
    expect(result.current.canDelete).toBe(false);
    expect(result.current.canViewAnalytics).toBe(false);
  });
});
```

---

## 7. マイグレーション計画

### 7.1 既存ユーザーのグループ割り当て

```bash
# 全既存ユーザーをUserグループに追加するスクリプト
# scripts/migrate_users_to_groups.sh

USER_POOL_ID="ap-northeast-1_XXXXX"

# 全ユーザーを取得
aws cognito-idp list-users \
  --user-pool-id $USER_POOL_ID \
  --query 'Users[].Username' \
  --output text | while read username; do
  
  # Userグループに追加
  aws cognito-idp admin-add-user-to-group \
    --user-pool-id $USER_POOL_ID \
    --username $username \
    --group-name User
  
  echo "Added $username to User group"
done
```

### 7.2 段階的デプロイ

1. Cognitoグループ作成（Terraform apply）
2. Lambda関数に権限チェック追加（デプロイ）
3. 既存ユーザーをUserグループに追加
4. フロントエンドUI制御追加（デプロイ）
5. 動作確認

---

## 8. パフォーマンス考慮事項

### 8.1 権限情報のキャッシュ

```python
# Lambda関数内でのキャッシュ（コンテナ再利用時に有効）
_role_cache = {}

def get_user_role_cached(user_id: str, claims: Dict) -> Role:
    if user_id in _role_cache:
        return _role_cache[user_id]
    
    role = get_user_role(claims)
    _role_cache[user_id] = role
    return role
```

### 8.2 API Gateway Authorizerキャッシュ

既存設定を維持（300秒キャッシュ）

---

## 9. セキュリティチェックリスト

- [x] バックエンドで権限チェック実装
- [x] フロントエンドでUI制御実装
- [x] 所有者チェック実装
- [x] 権限エラーの適切なハンドリング
- [x] 監査ログの記録
- [x] テストコードの作成
- [x] ドキュメント整備
