# システム構成図

## 1. 全体アーキテクチャ

```
┌─────────────────────────────────────────────────────────────────┐
│                         ユーザー（ブラウザ）                        │
└────────────────────────┬────────────────────────────────────────┘
                         │ HTTPS
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│                    CloudFront (CDN)                              │
│                  - SSL/TLS終端                                    │
│                  - 静的コンテンツ配信                               │
└────────────┬────────────────────────────┬───────────────────────┘
             │                            │
             │ 静的ファイル                 │ API リクエスト
             ▼                            ▼
┌──────────────────────┐      ┌──────────────────────────────────┐
│   S3 (Frontend)      │      │      API Gateway (REST API)       │
│   - React SPA        │      │      - CORS設定                    │
│   - HTML/CSS/JS      │      │      - Cognitoオーソライザー        │
└──────────────────────┘      └────────────┬─────────────────────┘
                                           │
                                           ▼
                              ┌──────────────────────────────────┐
                              │      Lambda Functions            │
                              │      - Python 3.11               │
                              │      - インシデントCRUD処理         │
                              │      - 画像処理                    │
                              │      - 検索処理                    │
                              └────┬──────────┬──────────┬────────┘
                                   │          │          │
                    ┌──────────────┘          │          └──────────────┐
                    ▼                         ▼                         ▼
         ┌────────────────────┐    ┌────────────────┐      ┌──────────────────┐
         │   DynamoDB         │    │  S3 (Images)   │      │  Cognito         │
         │   - incidents      │    │  - 画像保存     │      │  - User Pool     │
         │   - analytics      │    └────────────────┘      │  - ユーザー管理   │
         └────────────────────┘                            └──────────────────┘
                    │
                    │
         ┌──────────▼──────────────────────────────────────────────────┐
         │                    CloudWatch                                │
         │                    - Logs                                    │
         │                    - Alarms                                  │
         │                    - Metrics                                 │
         └──────────────────────────────────────────────────────────────┘
                    │
                    ▼
         ┌──────────────────────┐
         │        SNS           │
         │   - エラー通知        │
         └──────────────────────┘
                    │
                    ▼
         ┌──────────────────────┐
         │        SES           │
         │   - リマインドメール  │
         └──────────────────────┘

         ┌──────────────────────┐
         │   EventBridge        │
         │   - 日次バッチ起動    │
         └──────────────────────┘
```

---

## 2. 第一段階のアーキテクチャ（基本CRUD）

```
[ユーザー] 
    ↓ HTTPS
[CloudFront] → [S3: React SPA]
    ↓
[API Gateway]
    ↓
[Lambda: incidents-api]
    ↓
[DynamoDB: incidents-table]
    ↓
[CloudWatch Logs]
```

---

## 3. 段階別コンポーネント追加

### 第一段階
- CloudFront
- S3 (Frontend)
- API Gateway
- Lambda (incidents-api)
- DynamoDB (incidents-table)
- CloudWatch Logs
- SNS (エラー通知)

### 第二段階で追加
- S3 (Images)
- Lambda (画像処理機能追加)

### 第三段階で追加
- Cognito User Pool
- API Gateway Authorizer

### 第四段階で追加
- Cognito Groups (ロール管理)

### 第五段階で追加
- EventBridge
- Lambda (reminder-batch)
- Lambda (analytics-batch)
- SES
- DynamoDB (analytics-table)
- DynamoDB GSI (検索用インデックス)

---

## 4. ネットワーク構成

```
┌─────────────────────────────────────────────────────────────┐
│                         AWS Cloud                            │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐ │
│  │              VPC (オプション)                           │ │
│  │                                                         │ │
│  │  ┌─────────────────┐      ┌─────────────────┐         │ │
│  │  │  Private Subnet │      │  Private Subnet │         │ │
│  │  │   Lambda        │      │   Lambda        │         │ │
│  │  │   (AZ-a)        │      │   (AZ-c)        │         │ │
│  │  └─────────────────┘      └─────────────────┘         │ │
│  │                                                         │ │
│  └────────────────────────────────────────────────────────┘ │
│                                                              │
│  ※ Lambda + API Gateway構成ではVPCは必須ではない              │
│  ※ RDS利用時はVPC必須、DynamoDB利用時はVPC不要               │
└─────────────────────────────────────────────────────────────┘
```

---

## 5. データフロー

### 5.1 インシデント登録フロー
```
1. ユーザーが登録画面で入力
2. React → API Gateway (POST /incidents)
3. API Gateway → Lambda (incidents-api)
4. Lambda → DynamoDB (PutItem)
5. Lambda → CloudWatch Logs (ログ出力)
6. Lambda → API Gateway (レスポンス)
7. API Gateway → React (成功/失敗)
8. React → 一覧画面へ遷移
```

### 5.2 画像アップロードフロー（第二段階）
```
1. ユーザーが画像選択
2. React → API Gateway (POST /incidents/upload-url)
3. Lambda → S3 (署名付きURL生成)
4. React → S3 (直接アップロード)
5. React → API Gateway (POST /incidents with image_url)
6. Lambda → DynamoDB (画像URL保存)
```

### 5.3 認証フロー（第三段階）
```
1. ユーザーがログイン画面で入力
2. React → Cognito (認証リクエスト)
3. Cognito → React (JWTトークン)
4. React → LocalStorage (トークン保存)
5. React → API Gateway (Authorization Header付き)
6. API Gateway → Cognito Authorizer (トークン検証)
7. API Gateway → Lambda (認証済みリクエスト)
```

### 5.4 リマインドメールフロー（第五段階）
```
1. EventBridge (毎日9:00 JST)
2. EventBridge → Lambda (reminder-batch)
3. Lambda → DynamoDB (期日=翌日 & status=open)
4. Lambda → SES (メール送信)
5. Lambda → CloudWatch Logs
```

---

## 6. AWSサービス一覧

| サービス | 用途 | 段階 |
|---------|------|------|
| CloudFront | CDN、静的コンテンツ配信 | 第一 |
| S3 | フロントエンド配信、画像保存 | 第一、第二 |
| API Gateway | REST API公開 | 第一 |
| Lambda | バックエンド処理 | 第一 |
| DynamoDB | データ保存 | 第一 |
| CloudWatch | ログ、監視、アラーム | 第一 |
| SNS | エラー通知 | 第一 |
| Cognito | ユーザー認証・認可 | 第三 |
| EventBridge | スケジュール実行 | 第五 |
| SES | メール送信 | 第五 |

---

## 7. データベース選定

### DynamoDB vs RDS比較

| 項目 | DynamoDB | RDS (PostgreSQL) |
|------|----------|------------------|
| コスト | 低（小規模時） | 高（常時起動） |
| スケーラビリティ | 自動 | 手動 |
| 運用負荷 | 低 | 中 |
| クエリ柔軟性 | 低 | 高 |
| トランザクション | 制限あり | 完全対応 |

**選定結果**: DynamoDB
- 理由: サーバーレス構成との親和性、運用負荷の低さ、コスト効率

---

## 8. DynamoDBテーブル設計

### incidents-table
```
Partition Key: incident_id (String)
Sort Key: なし

Attributes:
- incident_id: String (UUID)
- title: String
- assignee: String
- due_date: String (ISO 8601)
- content: String
- status: String (open/closed)
- completed_date: String (ISO 8601)
- image_urls: List
- created_at: String (ISO 8601)
- updated_at: String (ISO 8601)
- created_by: String

GSI-1 (第五段階):
- Partition Key: status
- Sort Key: due_date
- 用途: 期日検索、リマインド対象抽出

GSI-2 (第五段階):
- Partition Key: assignee
- Sort Key: created_at
- 用途: 担当者別検索
```

### analytics-table（第五段階）
```
Partition Key: metric_type (String)
Sort Key: date (String)

Attributes:
- metric_type: String (weekly_count, status_count, etc.)
- date: String (YYYY-MM-DD)
- value: Number
- details: Map
```

---

## 9. セキュリティ設計

### 9.1 通信の暗号化
- CloudFront: HTTPS強制
- API Gateway: TLS 1.2以上

### 9.2 認証・認可
- Cognito User Pool: パスワードポリシー（8文字以上、大小英数字）
- JWT: 有効期限1時間
- Refresh Token: 有効期限30日

### 9.3 アクセス制御
- Lambda: 最小権限のIAMロール
- S3: バケットポリシーで制限
- DynamoDB: Lambda専用IAMロール

### 9.4 入力検証
- API Gateway: リクエストバリデーション
- Lambda: 入力値サニタイズ

---

## 10. 監視・ログ設計

### 10.1 CloudWatch Logs
```
ロググループ:
- /aws/lambda/incidents-api
- /aws/lambda/reminder-batch
- /aws/lambda/analytics-batch
- /aws/apigateway/incidents-api

保持期間: 30日
```

### 10.2 CloudWatch Alarms
```
アラーム:
- Lambda Error Rate > 5%
- API Gateway 5xx Error > 10件/5分
- DynamoDB Throttle > 0
```

### 10.3 ログ出力内容
```json
{
  "timestamp": "2024-01-01T00:00:00Z",
  "level": "INFO",
  "function": "create_incident",
  "user_id": "xxx",
  "incident_id": "xxx",
  "message": "Incident created successfully"
}
```

---

## 11. コスト見積もり（月額・第一段階）

| サービス | 想定使用量 | 月額コスト（USD） |
|---------|-----------|------------------|
| CloudFront | 10GB転送 | $1 |
| S3 | 1GB保存 | $0.02 |
| API Gateway | 10万リクエスト | $0.35 |
| Lambda | 10万実行、128MB | $0.20 |
| DynamoDB | オンデマンド、10万R/W | $1.25 |
| CloudWatch | ログ1GB | $0.50 |
| **合計** | | **約$3.32** |

※ 実際のコストは使用量により変動
※ 第五段階まで実装時は約$10-15/月を想定

---

## 12. Terraform管理対象

```
terraform/
├── main.tf              # プロバイダー設定
├── variables.tf         # 変数定義
├── outputs.tf           # 出力定義
├── modules/
│   ├── frontend/        # CloudFront + S3
│   ├── api/             # API Gateway + Lambda
│   ├── database/        # DynamoDB
│   ├── auth/            # Cognito (第三段階)
│   ├── storage/         # S3 Images (第二段階)
│   ├── batch/           # EventBridge + Lambda (第五段階)
│   └── monitoring/      # CloudWatch + SNS
└── environments/
    ├── dev/
    └── prod/
```
