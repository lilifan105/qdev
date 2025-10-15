# ユーザー認証機能 基本設計書

## 1. 認証方式選定

### 1.1 採用技術
- **AWS Cognito User Pool**: ユーザー認証・管理
- **JWT (JSON Web Token)**: 認証トークン
- **API Gateway Cognito Authorizer**: API認証

### 1.2 選定理由
- マネージドサービスで運用負荷が低い
- セキュリティベストプラクティスが組み込み済み
- API Gatewayとのネイティブ統合
- パスワードポリシー、MFA等の機能が標準装備
- スケーラビリティが高い

---

## 2. 認証フロー設計

### 2.1 サインアップフロー
```
1. ユーザーがメールアドレス・パスワードを入力
2. フロントエンドがCognito User Poolにサインアップリクエスト
3. Cognitoが検証コードをメール送信
4. ユーザーが検証コードを入力
5. アカウント有効化完了
```

### 2.2 ログインフロー
```
1. ユーザーがメールアドレス・パスワードを入力
2. フロントエンドがCognito User Poolに認証リクエスト
3. Cognitoが認証を検証
4. 成功時、IDトークン・アクセストークン・リフレッシュトークンを返却
5. フロントエンドがトークンをローカルストレージに保存
6. 以降のAPI呼び出し時、IDトークンをAuthorizationヘッダーに付与
```

### 2.3 API呼び出しフロー
```
1. フロントエンドがIDトークンをAuthorizationヘッダーに設定
2. API GatewayのCognito Authorizerがトークンを検証
3. 検証成功時、Lambda関数を実行
4. Lambda関数でユーザー情報（sub, email等）を取得
5. レスポンスを返却
```

### 2.4 トークンリフレッシュフロー
```
1. IDトークンの有効期限切れを検知
2. リフレッシュトークンを使用して新しいIDトークンを取得
3. 新しいトークンでAPI呼び出しを再試行
```

### 2.5 ログアウトフロー
```
1. ユーザーがログアウトボタンをクリック
2. フロントエンドがローカルストレージからトークンを削除
3. Cognitoにサインアウトリクエスト（オプション）
4. ログイン画面にリダイレクト
```

---

## 3. セッション管理設計

### 3.1 トークン保存方式
- **保存場所**: ブラウザのlocalStorage
- **保存内容**:
  - IDトークン (有効期限: 1時間)
  - アクセストークン (有効期限: 1時間)
  - リフレッシュトークン (有効期限: 30日)

### 3.2 トークン管理
- トークンの自動リフレッシュ機能実装
- トークン有効期限切れ時の自動ログアウト
- セキュリティ考慮事項:
  - XSS対策: Content Security Policy設定
  - HTTPS必須
  - トークンの暗号化は不要（JWT自体が署名済み）

### 3.3 セッションタイムアウト
- アイドルタイムアウト: 30分（フロントエンド実装）
- 絶対タイムアウト: リフレッシュトークンの有効期限（30日）

---

## 4. Cognito User Pool設定

### 4.1 基本設定
```
User Pool名: {environment}-incident-users
リージョン: ap-northeast-1
```

### 4.2 サインイン設定
- **サインイン方法**: メールアドレス
- **必須属性**:
  - email (検証必須)
  - name (表示名)

### 4.3 パスワードポリシー
```
最小文字数: 8文字
大文字必須: あり
小文字必須: あり
数字必須: あり
特殊文字必須: なし
```

### 4.4 MFA設定
- **初期リリース**: 無効
- **将来対応**: オプショナルMFA（SMS/TOTP）

### 4.5 メール設定
- **検証方法**: メールリンク
- **送信元**: Amazon SES (本番環境) / Cognito デフォルト (開発環境)

### 4.6 トークン有効期限
```
IDトークン: 1時間
アクセストークン: 1時間
リフレッシュトークン: 30日
```

---

## 5. API認証・認可設計

### 5.1 API Gateway Authorizer設定
```
タイプ: Cognito User Pool Authorizer
User Pool: {environment}-incident-users
トークンソース: Authorization ヘッダー
トークン検証: 自動（Cognito公開鍵使用）
```

### 5.2 Lambda関数でのユーザー情報取得
```python
def lambda_handler(event, context):
    # API Gatewayから渡されるユーザー情報
    claims = event['requestContext']['authorizer']['claims']
    user_id = claims['sub']  # Cognito User ID
    email = claims['email']
    name = claims.get('name', '')
    
    # 以降の処理でuser_idを使用
```

### 5.3 認証が必要なエンドポイント
- `POST /incidents` - インシデント登録
- `PUT /incidents/{id}` - インシデント更新
- `DELETE /incidents/{id}` - インシデント削除
- `POST /incidents/upload-url` - 画像アップロードURL生成

### 5.4 認証不要なエンドポイント
- `GET /incidents` - インシデント一覧取得（将来的に認証必須化を検討）
- `GET /incidents/{id}` - インシデント詳細取得（将来的に認証必須化を検討）

---

## 6. データモデル更新

### 6.1 DynamoDBテーブル更新
既存の`incidents`テーブルに以下のフィールドを追加:

```
created_by: String (Cognito User ID)
updated_by: String (Cognito User ID)
```

### 6.2 マイグレーション方針
- 既存データの`created_by`は`system`のまま保持
- 新規作成時から認証ユーザーIDを記録

---

## 7. エラーハンドリング

### 7.1 認証エラー
| エラーコード | HTTPステータス | メッセージ | 対応 |
|------------|--------------|----------|------|
| NotAuthorizedException | 401 | 認証に失敗しました | ログイン画面へリダイレクト |
| TokenExpiredException | 401 | セッションが期限切れです | トークンリフレッシュ or ログイン画面へ |
| InvalidTokenException | 401 | 無効なトークンです | ログイン画面へリダイレクト |
| UserNotFoundException | 404 | ユーザーが見つかりません | エラーメッセージ表示 |
| UsernameExistsException | 409 | このメールアドレスは既に登録されています | エラーメッセージ表示 |

### 7.2 フロントエンドエラーハンドリング
```javascript
// 401エラー時の共通処理
if (response.status === 401) {
  // トークンリフレッシュを試行
  const refreshed = await refreshToken();
  if (refreshed) {
    // リクエスト再試行
    return retryRequest();
  } else {
    // ログイン画面へリダイレクト
    redirectToLogin();
  }
}
```

---

## 8. セキュリティ考慮事項

### 8.1 HTTPS必須
- 本番環境では全通信をHTTPS化
- CloudFront + ACM証明書使用

### 8.2 CORS設定
```
許可オリジン: 
  - 開発: http://localhost:3000
  - 本番: https://yourdomain.com
許可メソッド: GET, POST, PUT, DELETE, OPTIONS
許可ヘッダー: Content-Type, Authorization
```

### 8.3 XSS対策
- Content Security Policy設定
- React標準のエスケープ処理活用

### 8.4 CSRF対策
- JWTトークン使用により対策済み
- SameSite Cookie属性設定（将来的にCookie使用時）

---

## 9. 画面遷移更新

### 9.1 新規画面
- ログイン画面 (`/login`)
- サインアップ画面 (`/signup`)
- パスワードリセット画面 (`/reset-password`) - 将来対応

### 9.2 認証状態による制御
```
未認証時:
  - ログイン画面のみアクセス可能
  - 他の画面へのアクセスはログイン画面へリダイレクト

認証済み時:
  - 全画面アクセス可能
  - ログイン画面へのアクセスは一覧画面へリダイレクト
```

---

## 10. 非機能要件

### 10.1 パフォーマンス
- トークン検証: 50ms以内
- ログイン処理: 2秒以内

### 10.2 可用性
- Cognito SLA: 99.9%
- 認証失敗時のフォールバック: エラーメッセージ表示

### 10.3 スケーラビリティ
- Cognitoは自動スケール
- 同時ログインユーザー数: 制限なし

---

## 11. 実装優先順位

### Phase 1: 基本認証機能
1. Cognito User Pool作成
2. サインアップ・ログイン画面実装
3. API Gateway Authorizer設定
4. 既存APIに認証追加

### Phase 2: トークン管理
1. トークンリフレッシュ機能
2. 自動ログアウト機能
3. エラーハンドリング強化

### Phase 3: UX改善
1. パスワードリセット機能
2. メール検証フロー改善
3. ローディング表示最適化

---

## 12. テスト方針

### 12.1 単体テスト
- Cognito統合テスト（モック使用）
- トークン検証ロジックテスト

### 12.2 結合テスト
- ログインフロー全体テスト
- API認証テスト
- トークンリフレッシュテスト

### 12.3 セキュリティテスト
- 無効なトークンでのアクセステスト
- 期限切れトークンテスト
- CORS設定テスト

---

## 13. 運用考慮事項

### 13.1 ユーザー管理
- AWS Consoleから手動でユーザー管理可能
- 将来的に管理画面実装を検討

### 13.2 監視
- CloudWatch Logsで認証ログ監視
- 認証失敗率のメトリクス監視

### 13.3 コスト
- Cognito料金: 月間アクティブユーザー(MAU)課金
- 無料枠: 50,000 MAU/月
- 超過時: $0.0055/MAU

---

## 14. 今後の拡張

### 14.1 ソーシャルログイン
- Google, GitHub等のIDプロバイダー連携

### 14.2 MFA
- SMS/TOTPによる二要素認証

### 14.3 シングルサインオン (SSO)
- SAML 2.0対応

### 14.4 監査ログ
- ログイン履歴の記録・表示
