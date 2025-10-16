# 検索機能 基本設計書

## 1. 検索機能概要

### 1.1 目的
インシデント一覧から条件を指定して効率的にインシデントを検索できる機能を提供する。

### 1.2 検索方式の選定
**採用方式**: DynamoDB Scan + フィルター式

**選定理由**:
- データ量が少ない段階では十分な性能
- 追加インフラ不要でコスト最小
- 実装がシンプル
- 将来的にElasticSearchへの移行も可能

---

## 2. 検索条件

### 2.1 検索可能項目

| 項目 | 検索方法 | 例 |
|------|---------|-----|
| キーワード | タイトル・内容の部分一致 | "エラー" |
| 担当者 | 完全一致 | "山田太郎" |
| ステータス | 完全一致 | open/closed |
| 期日範囲 | 範囲指定 | 2024-01-01 ～ 2024-12-31 |
| 作成者 | 完全一致 | ユーザーID |

### 2.2 検索ロジック
- 複数条件はAND条件
- キーワードはタイトルまたは内容に含まれる（OR条件）
- 空の検索条件は全件取得と同じ

---

## 3. API設計

### 3.1 エンドポイント
```
GET /incidents/search
```

### 3.2 クエリパラメータ
```
keyword: string (optional) - タイトル・内容の検索キーワード
assignee: string (optional) - 担当者名
status: string (optional) - ステータス (open/closed)
due_date_from: string (optional) - 期日開始 (YYYY-MM-DD)
due_date_to: string (optional) - 期日終了 (YYYY-MM-DD)
created_by: string (optional) - 作成者ID
page: integer (optional) - ページ番号 (default: 1)
limit: integer (optional) - 件数 (default: 20, max: 100)
```

### 3.3 レスポンス例
```json
{
  "status": "success",
  "data": {
    "incidents": [
      {
        "incident_id": "xxx",
        "title": "システムエラー調査",
        "assignee": "山田太郎",
        "due_date": "2024-12-31",
        "status": "open",
        "content": "...",
        "created_at": "2024-01-01T10:00:00Z"
      }
    ],
    "pagination": {
      "current_page": 1,
      "total_pages": 3,
      "total_count": 45,
      "limit": 20
    }
  }
}
```

---

## 4. DynamoDB検索実装

### 4.1 Scan + FilterExpression
```python
filter_expressions = []
expression_values = {}

if keyword:
    filter_expressions.append("(contains(title, :keyword) OR contains(content, :keyword))")
    expression_values[':keyword'] = keyword

if assignee:
    filter_expressions.append("assignee = :assignee")
    expression_values[':assignee'] = assignee

if status:
    filter_expressions.append("#status = :status")
    expression_values[':status'] = status

if due_date_from:
    filter_expressions.append("due_date >= :from")
    expression_values[':from'] = due_date_from

if due_date_to:
    filter_expressions.append("due_date <= :to")
    expression_values[':to'] = due_date_to

filter_expression = " AND ".join(filter_expressions)
```

### 4.2 パフォーマンス考慮
- 初期段階: Scan方式で十分
- データ量増加時: GSI（Global Secondary Index）追加を検討
- 1万件超: ElasticSearch移行を検討

---

## 5. フロントエンド設計

### 5.1 検索UI配置
一覧画面の上部に検索フォームを配置

### 5.2 検索フォーム項目
```
┌─────────────────────────────────────┐
│ キーワード: [____________]          │
│ 担当者: [____________]              │
│ ステータス: [▼全て/未完了/完了]    │
│ 期日: [____/__/__] ～ [____/__/__]  │
│ [検索] [クリア]                     │
└─────────────────────────────────────┘
```

### 5.3 検索結果表示
- 検索条件を保持したまま結果表示
- ページネーション対応
- 検索条件のクリアボタン

---

## 6. 権限制御

### 6.1 検索権限
- 全ロール（Admin/User/ReadOnly）が検索可能
- 検索結果は権限に関わらず全件表示

### 6.2 将来拡張
- 一般ユーザーは自分が作成したインシデントのみ検索可能にする設定

---

## 7. 非機能要件

### 7.1 パフォーマンス
- 検索レスポンス: 2秒以内
- 1000件以下のデータ量を想定

### 7.2 ユーザビリティ
- 検索条件の保存（ブラウザのlocalStorage）
- よく使う検索条件の保存機能（将来実装）

---

## 8. 実装優先順位

### Phase 1: 基本検索
1. キーワード検索
2. ステータス検索
3. 担当者検索

### Phase 2: 高度な検索
1. 期日範囲検索
2. 作成者検索

### Phase 3: UX改善
1. 検索条件の保存
2. 検索履歴表示
