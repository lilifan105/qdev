# ユーザー認証機能 詳細設計書

## 1. Cognito User Pool詳細設計

### 1.1 Terraform設定
```hcl
resource "aws_cognito_user_pool" "main" {
  name = "${var.environment}-incident-users"

  username_attributes      = ["email"]
  auto_verified_attributes = ["email"]

  password_policy {
    minimum_length    = 8
    require_lowercase = true
    require_uppercase = true
    require_numbers   = true
    require_symbols   = false
  }

  schema {
    name                = "email"
    attribute_data_type = "String"
    required            = true
    mutable             = false
  }

  schema {
    name                = "name"
    attribute_data_type = "String"
    required            = true
    mutable             = true
  }

  email_configuration {
    email_sending_account = "COGNITO_DEFAULT"
  }

  verification_message_template {
    default_email_option = "CONFIRM_WITH_CODE"
    email_subject        = "インシデント管理システム - 検証コード"
    email_message        = "検証コード: {####}"
  }

  account_recovery_setting {
    recovery_mechanism {
      name     = "verified_email"
      priority = 1
    }
  }

  tags = {
    Environment = var.environment
    Project     = "incident-management"
  }
}

resource "aws_cognito_user_pool_client" "web" {
  name         = "${var.environment}-incident-web-client"
  user_pool_id = aws_cognito_user_pool.main.id

  explicit_auth_flows = [
    "ALLOW_USER_PASSWORD_AUTH",
    "ALLOW_REFRESH_TOKEN_AUTH",
    "ALLOW_USER_SRP_AUTH"
  ]

  token_validity_units {
    access_token  = "hours"
    id_token      = "hours"
    refresh_token = "days"
  }

  access_token_validity  = 1
  id_token_validity      = 1
  refresh_token_validity = 30

  prevent_user_existence_errors = "ENABLED"
}
```

### 1.2 出力値
```hcl
output "cognito_user_pool_id" {
  value = aws_cognito_user_pool.main.id
}

output "cognito_user_pool_arn" {
  value = aws_cognito_user_pool.main.arn
}

output "cognito_client_id" {
  value = aws_cognito_user_pool_client.web.id
}
```

---

## 2. 認証トークン管理詳細設計

### 2.1 トークン構造
```javascript
// IDトークンのペイロード例
{
  "sub": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "email": "user@example.com",
  "name": "山田太郎",
  "cognito:username": "user@example.com",
  "iss": "https://cognito-idp.ap-northeast-1.amazonaws.com/ap-northeast-1_XXXXX",
  "aud": "client-id",
  "token_use": "id",
  "auth_time": 1234567890,
  "exp": 1234571490,
  "iat": 1234567890
}
```

### 2.2 フロントエンド - トークン管理クラス
```typescript
// src/utils/authToken.ts
interface TokenSet {
  idToken: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

class AuthTokenManager {
  private static readonly STORAGE_KEY = 'auth_tokens';
  private static readonly REFRESH_THRESHOLD = 5 * 60 * 1000; // 5分前

  static saveTokens(tokens: TokenSet): void {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(tokens));
  }

  static getTokens(): TokenSet | null {
    const data = localStorage.getItem(this.STORAGE_KEY);
    return data ? JSON.parse(data) : null;
  }

  static clearTokens(): void {
    localStorage.removeItem(this.STORAGE_KEY);
  }

  static getIdToken(): string | null {
    const tokens = this.getTokens();
    return tokens?.idToken || null;
  }

  static isTokenExpired(): boolean {
    const tokens = this.getTokens();
    if (!tokens) return true;
    return Date.now() >= tokens.expiresAt;
  }

  static shouldRefresh(): boolean {
    const tokens = this.getTokens();
    if (!tokens) return false;
    return Date.now() >= (tokens.expiresAt - this.REFRESH_THRESHOLD);
  }
}

export default AuthTokenManager;
```

### 2.3 トークンリフレッシュ処理
```typescript
// src/utils/authRefresh.ts
import { CognitoIdentityProviderClient, InitiateAuthCommand } from "@aws-sdk/client-cognito-identity-provider";
import AuthTokenManager from './authToken';

const cognitoClient = new CognitoIdentityProviderClient({
  region: process.env.REACT_APP_AWS_REGION
});

export async function refreshAuthToken(): Promise<boolean> {
  try {
    const tokens = AuthTokenManager.getTokens();
    if (!tokens?.refreshToken) return false;

    const command = new InitiateAuthCommand({
      AuthFlow: 'REFRESH_TOKEN_AUTH',
      ClientId: process.env.REACT_APP_COGNITO_CLIENT_ID!,
      AuthParameters: {
        REFRESH_TOKEN: tokens.refreshToken
      }
    });

    const response = await cognitoClient.send(command);
    
    if (response.AuthenticationResult) {
      const newTokens: TokenSet = {
        idToken: response.AuthenticationResult.IdToken!,
        accessToken: response.AuthenticationResult.AccessToken!,
        refreshToken: tokens.refreshToken,
        expiresAt: Date.now() + (response.AuthenticationResult.ExpiresIn! * 1000)
      };
      
      AuthTokenManager.saveTokens(newTokens);
      return true;
    }
    
    return false;
  } catch (error) {
    console.error('Token refresh failed:', error);
    AuthTokenManager.clearTokens();
    return false;
  }
}
```

---

## 3. API認証・認可詳細設計

### 3.1 API Gateway Authorizer設定
```hcl
# terraform/modules/api_gateway/cognito_authorizer.tf
resource "aws_api_gateway_authorizer" "cognito" {
  name            = "${var.environment}-cognito-authorizer"
  rest_api_id     = aws_api_gateway_rest_api.main.id
  type            = "COGNITO_USER_POOLS"
  provider_arns   = [var.cognito_user_pool_arn]
  identity_source = "method.request.header.Authorization"
}
```

### 3.2 認証が必要なエンドポイント設定
```hcl
# POST /incidents - 認証必須
resource "aws_api_gateway_method" "incidents_post" {
  rest_api_id   = aws_api_gateway_rest_api.main.id
  resource_id   = aws_api_gateway_resource.incidents.id
  http_method   = "POST"
  authorization = "COGNITO_USER_POOLS"
  authorizer_id = aws_api_gateway_authorizer.cognito.id
}

# PUT /incidents/{id} - 認証必須
resource "aws_api_gateway_method" "incidents_put" {
  rest_api_id   = aws_api_gateway_rest_api.main.id
  resource_id   = aws_api_gateway_resource.incident_id.id
  http_method   = "PUT"
  authorization = "COGNITO_USER_POOLS"
  authorizer_id = aws_api_gateway_authorizer.cognito.id
}

# DELETE /incidents/{id} - 認証必須
resource "aws_api_gateway_method" "incidents_delete" {
  rest_api_id   = aws_api_gateway_rest_api.main.id
  resource_id   = aws_api_gateway_resource.incident_id.id
  http_method   = "DELETE"
  authorization = "COGNITO_USER_POOLS"
  authorizer_id = aws_api_gateway_authorizer.cognito.id
}
```

### 3.3 Lambda関数でのユーザー情報取得
```python
# lambda/common/auth.py
from typing import Dict, Optional

class AuthContext:
    """認証コンテキストクラス"""
    
    def __init__(self, event: Dict):
        self.event = event
        self._claims = None
    
    @property
    def claims(self) -> Optional[Dict]:
        """Cognitoクレーム情報を取得"""
        if self._claims is None:
            try:
                self._claims = self.event['requestContext']['authorizer']['claims']
            except KeyError:
                self._claims = {}
        return self._claims
    
    @property
    def user_id(self) -> Optional[str]:
        """ユーザーID (Cognito sub) を取得"""
        return self.claims.get('sub')
    
    @property
    def email(self) -> Optional[str]:
        """メールアドレスを取得"""
        return self.claims.get('email')
    
    @property
    def name(self) -> Optional[str]:
        """ユーザー名を取得"""
        return self.claims.get('name', '')
    
    def is_authenticated(self) -> bool:
        """認証済みかどうかを判定"""
        return self.user_id is not None
```

### 3.4 Lambda関数での使用例
```python
# lambda/incidents/lambda_function.py
from common.auth import AuthContext
from common.logger import get_logger
from common.response import success_response, error_response

logger = get_logger(__name__)

def lambda_handler(event, context):
    auth = AuthContext(event)
    
    # 認証チェック（API Gatewayで既に検証済みだが念のため）
    if not auth.is_authenticated():
        return error_response(401, 'Unauthorized')
    
    logger.info(f"User {auth.user_id} ({auth.email}) is creating an incident")
    
    # インシデント作成処理
    incident_data = {
        'created_by': auth.user_id,
        'created_by_email': auth.email,
        'created_by_name': auth.name,
        # ... その他のフィールド
    }
    
    # DynamoDBに保存
    # ...
    
    return success_response(incident_data)
```

---

## 4. フロントエンド認証統合設計

### 4.1 認証コンテキスト
```typescript
// src/contexts/AuthContext.tsx
import React, { createContext, useContext, useState, useEffect } from 'react';
import { CognitoIdentityProviderClient, InitiateAuthCommand, SignUpCommand } from "@aws-sdk/client-cognito-identity-provider";
import AuthTokenManager from '../utils/authToken';
import { refreshAuthToken } from '../utils/authRefresh';

interface User {
  id: string;
  email: string;
  name: string;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, name: string) => Promise<void>;
  logout: () => void;
  refreshToken: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const cognitoClient = new CognitoIdentityProviderClient({
    region: process.env.REACT_APP_AWS_REGION
  });

  useEffect(() => {
    // 初期化時にトークンから復元
    const initAuth = async () => {
      const tokens = AuthTokenManager.getTokens();
      if (tokens && !AuthTokenManager.isTokenExpired()) {
        // トークンからユーザー情報をデコード
        const payload = JSON.parse(atob(tokens.idToken.split('.')[1]));
        setUser({
          id: payload.sub,
          email: payload.email,
          name: payload.name || ''
        });
      }
      setIsLoading(false);
    };
    initAuth();
  }, []);

  const login = async (email: string, password: string) => {
    const command = new InitiateAuthCommand({
      AuthFlow: 'USER_PASSWORD_AUTH',
      ClientId: process.env.REACT_APP_COGNITO_CLIENT_ID!,
      AuthParameters: {
        USERNAME: email,
        PASSWORD: password
      }
    });

    const response = await cognitoClient.send(command);
    
    if (response.AuthenticationResult) {
      const tokens = {
        idToken: response.AuthenticationResult.IdToken!,
        accessToken: response.AuthenticationResult.AccessToken!,
        refreshToken: response.AuthenticationResult.RefreshToken!,
        expiresAt: Date.now() + (response.AuthenticationResult.ExpiresIn! * 1000)
      };
      
      AuthTokenManager.saveTokens(tokens);
      
      const payload = JSON.parse(atob(tokens.idToken.split('.')[1]));
      setUser({
        id: payload.sub,
        email: payload.email,
        name: payload.name || ''
      });
    }
  };

  const signup = async (email: string, password: string, name: string) => {
    const command = new SignUpCommand({
      ClientId: process.env.REACT_APP_COGNITO_CLIENT_ID!,
      Username: email,
      Password: password,
      UserAttributes: [
        { Name: 'email', Value: email },
        { Name: 'name', Value: name }
      ]
    });

    await cognitoClient.send(command);
  };

  const logout = () => {
    AuthTokenManager.clearTokens();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated: !!user,
      isLoading,
      login,
      signup,
      logout,
      refreshToken: refreshAuthToken
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
```

### 4.2 API呼び出し時の認証ヘッダー追加
```typescript
// src/api/client.ts
import axios, { AxiosInstance, AxiosError } from 'axios';
import AuthTokenManager from '../utils/authToken';
import { refreshAuthToken } from '../utils/authRefresh';

const apiClient: AxiosInstance = axios.create({
  baseURL: process.env.REACT_APP_API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// リクエストインターセプター
apiClient.interceptors.request.use(
  async (config) => {
    // トークンリフレッシュが必要かチェック
    if (AuthTokenManager.shouldRefresh()) {
      await refreshAuthToken();
    }

    // IDトークンを取得してヘッダーに追加
    const idToken = AuthTokenManager.getIdToken();
    if (idToken) {
      config.headers.Authorization = `Bearer ${idToken}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// レスポンスインターセプター
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config;

    // 401エラーの場合、トークンリフレッシュを試行
    if (error.response?.status === 401 && originalRequest) {
      const refreshed = await refreshAuthToken();
      
      if (refreshed) {
        // トークンリフレッシュ成功、リクエスト再試行
        const idToken = AuthTokenManager.getIdToken();
        if (idToken) {
          originalRequest.headers.Authorization = `Bearer ${idToken}`;
        }
        return apiClient(originalRequest);
      } else {
        // トークンリフレッシュ失敗、ログイン画面へ
        AuthTokenManager.clearTokens();
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;
```

### 4.3 プライベートルート保護
```typescript
// src/components/PrivateRoute.tsx
import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

interface PrivateRouteProps {
  children: React.ReactNode;
}

const PrivateRoute: React.FC<PrivateRouteProps> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <div>Loading...</div>;
  }

  return isAuthenticated ? <>{children}</> : <Navigate to="/login" />;
};

export default PrivateRoute;
```

---

## 5. ログ設計更新

### 5.1 認証関連ログ
```python
# lambda/common/logger.py に追加
def log_auth_event(logger, event_type: str, user_id: str, details: dict = None):
    """認証イベントをログ出力"""
    log_data = {
        'event_type': event_type,
        'user_id': user_id,
        'timestamp': datetime.utcnow().isoformat(),
        'details': details or {}
    }
    logger.info(f"AUTH_EVENT: {json.dumps(log_data)}")
```

### 5.2 ログ出力例
```python
# インシデント作成時
log_auth_event(logger, 'INCIDENT_CREATED', auth.user_id, {
    'incident_id': incident_id,
    'email': auth.email
})

# インシデント更新時
log_auth_event(logger, 'INCIDENT_UPDATED', auth.user_id, {
    'incident_id': incident_id,
    'email': auth.email
})

# インシデント削除時
log_auth_event(logger, 'INCIDENT_DELETED', auth.user_id, {
    'incident_id': incident_id,
    'email': auth.email
})
```

### 5.3 CloudWatch Logs Insights クエリ
```
# 特定ユーザーの操作履歴
fields @timestamp, event_type, details.incident_id
| filter user_id = "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
| sort @timestamp desc

# 認証エラーの集計
fields @timestamp, message
| filter @message like /AUTH_EVENT/
| filter event_type = "AUTH_FAILED"
| stats count() by bin(5m)
```

---

## 6. エラーハンドリング詳細

### 6.1 フロントエンドエラーハンドリング
```typescript
// src/utils/authErrors.ts
export class AuthError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

export function handleAuthError(error: any): AuthError {
  if (error.name === 'NotAuthorizedException') {
    return new AuthError(
      'メールアドレスまたはパスワードが正しくありません',
      'NOT_AUTHORIZED',
      401
    );
  }
  
  if (error.name === 'UserNotFoundException') {
    return new AuthError(
      'ユーザーが見つかりません',
      'USER_NOT_FOUND',
      404
    );
  }
  
  if (error.name === 'UsernameExistsException') {
    return new AuthError(
      'このメールアドレスは既に登録されています',
      'USER_EXISTS',
      409
    );
  }
  
  if (error.name === 'InvalidPasswordException') {
    return new AuthError(
      'パスワードは8文字以上で、大文字・小文字・数字を含む必要があります',
      'INVALID_PASSWORD',
      400
    );
  }
  
  return new AuthError(
    '認証エラーが発生しました',
    'UNKNOWN_ERROR',
    500
  );
}
```

### 6.2 ログイン画面でのエラー表示
```typescript
// src/pages/Login.tsx (抜粋)
const handleLogin = async (e: React.FormEvent) => {
  e.preventDefault();
  setError('');
  setIsLoading(true);

  try {
    await login(email, password);
    navigate('/');
  } catch (err) {
    const authError = handleAuthError(err);
    setError(authError.message);
  } finally {
    setIsLoading(false);
  }
};
```

---

## 7. テスト設計

### 7.1 Lambda関数単体テスト
```python
# lambda/tests/test_auth.py
import pytest
from common.auth import AuthContext

def test_auth_context_with_valid_claims():
    event = {
        'requestContext': {
            'authorizer': {
                'claims': {
                    'sub': 'user-123',
                    'email': 'test@example.com',
                    'name': 'Test User'
                }
            }
        }
    }
    
    auth = AuthContext(event)
    assert auth.is_authenticated() == True
    assert auth.user_id == 'user-123'
    assert auth.email == 'test@example.com'
    assert auth.name == 'Test User'

def test_auth_context_without_claims():
    event = {'requestContext': {}}
    
    auth = AuthContext(event)
    assert auth.is_authenticated() == False
    assert auth.user_id is None
```

### 7.2 フロントエンド単体テスト
```typescript
// src/utils/__tests__/authToken.test.ts
import AuthTokenManager from '../authToken';

describe('AuthTokenManager', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('should save and retrieve tokens', () => {
    const tokens = {
      idToken: 'id-token',
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      expiresAt: Date.now() + 3600000
    };

    AuthTokenManager.saveTokens(tokens);
    const retrieved = AuthTokenManager.getTokens();

    expect(retrieved).toEqual(tokens);
  });

  test('should detect expired tokens', () => {
    const tokens = {
      idToken: 'id-token',
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      expiresAt: Date.now() - 1000
    };

    AuthTokenManager.saveTokens(tokens);
    expect(AuthTokenManager.isTokenExpired()).toBe(true);
  });
});
```

---

## 8. マイグレーション計画

### 8.1 DynamoDBテーブル更新
既存の`incidents`テーブルに新しいフィールドを追加（スキーマレスなので自動対応）

### 8.2 既存データの扱い
- `created_by`が存在しない既存データは`system`として扱う
- フロントエンドで表示時に`system`の場合は「システム」と表示

### 8.3 段階的移行
1. 認証機能をオプショナルとして実装
2. 一定期間、認証なしでもアクセス可能
3. 全ユーザーが移行後、認証を必須化

---

## 9. パフォーマンス最適化

### 9.1 トークンキャッシュ
- メモリ内にトークンをキャッシュ（localStorageへのアクセス削減）
- トークンリフレッシュの並列実行防止

### 9.2 API Gateway Authorizerキャッシュ
```hcl
resource "aws_api_gateway_authorizer" "cognito" {
  # ...
  authorizer_result_ttl_in_seconds = 300  # 5分間キャッシュ
}
```

---

## 10. セキュリティチェックリスト

- [ ] HTTPS通信の強制
- [ ] トークンの安全な保存（localStorage使用）
- [ ] XSS対策（CSP設定）
- [ ] CORS設定の適切な制限
- [ ] パスワードポリシーの適用
- [ ] トークン有効期限の適切な設定
- [ ] 認証エラーの適切なハンドリング
- [ ] ログ出力時のPII情報マスキング
- [ ] API Gatewayでのレート制限設定
- [ ] CloudWatch Logsでの監視設定
