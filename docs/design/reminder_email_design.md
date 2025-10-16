# リマインドメール機能 基本設計書

## 1. リマインドメール機能概要

### 1.1 目的
期日が近いインシデントの担当者に自動でリマインドメールを送信し、対応漏れを防ぐ。

### 1.2 送信タイミング
- 期日の3日前
- 期日当日
- 期日超過後（毎日）

---

## 2. システム構成

### 2.1 アーキテクチャ
```
EventBridge (日次実行)
    ↓
Lambda (リマインドチェック)
    ↓
DynamoDB (インシデント取得)
    ↓
SES (メール送信)
```

### 2.2 実行スケジュール
- 毎日 09:00 JST (00:00 UTC)
- EventBridge Ruleで定義

---

## 3. リマインド対象の抽出

### 3.1 抽出条件
```python
# 期日3日前
due_date == today + 3 days AND status == 'open'

# 期日当日
due_date == today AND status == 'open'

# 期日超過
due_date < today AND status == 'open'
```

### 3.2 除外条件
- ステータスが完了（closed）
- 担当者のメールアドレスが未設定
- 同じインシデントに対して24時間以内に送信済み

---

## 4. メール内容

### 4.1 件名
```
【期日3日前】インシデント: {title}
【期日当日】インシデント: {title}
【期日超過】インシデント: {title}
```

### 4.2 本文テンプレート
```
{assignee} 様

インシデント管理システムからのお知らせです。

以下のインシデントの期日が近づいています。

━━━━━━━━━━━━━━━━━━━━━━
インシデントID: {incident_id}
タイトル: {title}
期日: {due_date}
ステータス: {status}
━━━━━━━━━━━━━━━━━━━━━━

詳細はこちら:
{incident_url}

※このメールは自動送信されています。
```

---

## 5. Lambda関数設計

### 5.1 関数名
```
{environment}-incident-reminder
```

### 5.2 処理フロー
```python
def lambda_handler(event, context):
    # 1. 今日の日付を取得
    today = datetime.now().date()
    
    # 2. リマインド対象を抽出
    targets = get_reminder_targets(today)
    
    # 3. 各対象にメール送信
    for target in targets:
        send_reminder_email(target)
    
    # 4. 送信履歴を記録
    save_reminder_history(targets)
    
    return {
        'statusCode': 200,
        'body': f'Sent {len(targets)} reminder emails'
    }
```

### 5.3 環境変数
```
TABLE_NAME: インシデントテーブル名
HISTORY_TABLE_NAME: 送信履歴テーブル名
FROM_EMAIL: 送信元メールアドレス
FRONTEND_URL: フロントエンドURL
```

---

## 6. DynamoDB設計

### 6.1 送信履歴テーブル
```
テーブル名: {environment}-reminder-history

パーティションキー: incident_id (String)
ソートキー: sent_at (String) - ISO8601形式

属性:
- incident_id: String
- sent_at: String (ISO8601)
- reminder_type: String (3days_before/due_date/overdue)
- recipient_email: String
- status: String (success/failed)
```

### 6.2 重複送信防止
```python
# 24時間以内の送信履歴をチェック
response = history_table.query(
    KeyConditionExpression='incident_id = :id AND sent_at > :time',
    ExpressionAttributeValues={
        ':id': incident_id,
        ':time': (datetime.now() - timedelta(hours=24)).isoformat()
    }
)

if response['Count'] > 0:
    # 24時間以内に送信済み
    return False
```

---

## 7. SES設定

### 7.1 送信元メールアドレス
```
noreply@yourdomain.com
```

### 7.2 検証
- 開発環境: サンドボックスモード（検証済みアドレスのみ）
- 本番環境: 本番アクセス申請

### 7.3 送信制限
- 初期: 200通/日
- 必要に応じて上限緩和申請

---

## 8. EventBridge設定

### 8.1 Terraform設定
```hcl
resource "aws_cloudwatch_event_rule" "reminder" {
  name                = "${var.environment}-incident-reminder"
  description         = "Daily reminder for incidents"
  schedule_expression = "cron(0 0 * * ? *)"  # 毎日00:00 UTC (09:00 JST)
}

resource "aws_cloudwatch_event_target" "reminder" {
  rule      = aws_cloudwatch_event_rule.reminder.name
  target_id = "ReminderLambda"
  arn       = aws_lambda_function.reminder.arn
}
```

---

## 9. エラーハンドリング

### 9.1 メール送信失敗時
- CloudWatch Logsにエラー記録
- SNSで管理者に通知
- 送信履歴にfailedステータスを記録

### 9.2 Lambda実行失敗時
- CloudWatch Alarmで検知
- SNSで管理者に通知
- 翌日の実行で再試行

---

## 10. 監視・ログ

### 10.1 CloudWatch Logs
```
/aws/lambda/{environment}-incident-reminder
```

### 10.2 メトリクス
- 送信成功数
- 送信失敗数
- 実行時間

### 10.3 アラーム
- 送信失敗率が50%超
- Lambda実行エラー

---

## 11. コスト試算

### 11.1 Lambda
- 実行回数: 30回/月
- 実行時間: 平均5秒
- コスト: ほぼ無料（無料枠内）

### 11.2 SES
- 送信数: 100通/日 × 30日 = 3,000通/月
- コスト: $0.30/月（$0.10/1000通）

### 11.3 DynamoDB
- 送信履歴: 3,000件/月
- コスト: ほぼ無料（無料枠内）

**合計**: 約$0.30/月

---

## 12. セキュリティ考慮事項

### 12.1 メール内容
- 個人情報は最小限
- インシデント詳細はURLリンクのみ

### 12.2 IAM権限
- Lambda: DynamoDB読み取り、SES送信のみ
- 最小権限の原則

---

## 13. テスト方針

### 13.1 単体テスト
- リマインド対象抽出ロジック
- メール送信処理
- 重複送信防止

### 13.2 結合テスト
- EventBridge → Lambda連携
- Lambda → SES連携
- エラーハンドリング

---

## 14. 実装優先順位

### Phase 1: 基本機能
1. 期日当日のリマインド
2. メール送信機能
3. 送信履歴記録

### Phase 2: 拡張機能
1. 期日3日前のリマインド
2. 期日超過のリマインド
3. 重複送信防止

### Phase 3: 運用改善
1. 送信時刻のカスタマイズ
2. リマインド設定のON/OFF
3. 送信履歴の画面表示
