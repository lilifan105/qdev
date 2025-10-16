# 検索機能 詳細設計書

## 1. Lambda関数詳細設計

### 1.1 関数実装
```python
# lambda/incidents/lambda_function.py に追加

@app.get("/incidents/search")
@tracer.capture_method
def search_incidents():
    """インシデント検索"""
    try:
        auth = AuthContext(app.current_event.raw_event)
        role = get_user_role(auth.claims)
        check_permission(role, Permission.READ)
        
        params = app.current_event.query_string_parameters or {}
        keyword = params.get('keyword', '').strip()
        assignee = params.get('assignee', '').strip()
        status = params.get('status', '').strip()
        due_date_from = params.get('due_date_from', '').strip()
        due_date_to = params.get('due_date_to', '').strip()
        page = int(params.get('page', 1))
        limit = min(int(params.get('limit', 20)), 100)
        
        # フィルター式構築
        filter_parts = []
        expr_values = {}
        expr_names = {}
        
        if keyword:
            filter_parts.append("(contains(title, :keyword) OR contains(content, :keyword))")
            expr_values[':keyword'] = keyword
        
        if assignee:
            filter_parts.append("assignee = :assignee")
            expr_values[':assignee'] = assignee
        
        if status:
            filter_parts.append("#status = :status")
            expr_values[':status'] = status
            expr_names['#status'] = 'status'
        
        if due_date_from:
            filter_parts.append("due_date >= :from")
            expr_values[':from'] = due_date_from
        
        if due_date_to:
            filter_parts.append("due_date <= :to")
            expr_values[':to'] = due_date_to
        
        # Scan実行
        scan_kwargs = {}
        if filter_parts:
            scan_kwargs['FilterExpression'] = ' AND '.join(filter_parts)
            scan_kwargs['ExpressionAttributeValues'] = expr_values
            if expr_names:
                scan_kwargs['ExpressionAttributeNames'] = expr_names
        
        response = table.scan(**scan_kwargs)
        items = response.get('Items', [])
        
        # ページネーション
        start_idx = (page - 1) * limit
        end_idx = start_idx + limit
        paginated_items = items[start_idx:end_idx]
        
        result = {
            'incidents': paginated_items,
            'pagination': {
                'current_page': page,
                'total_pages': (len(items) + limit - 1) // limit,
                'total_count': len(items),
                'limit': limit
            }
        }
        
        return success_response(result)
        
    except PermissionError as e:
        return error_response(403, 'FORBIDDEN', str(e))
    except Exception as e:
        log_error('Search failed', error=str(e))
        return error_response(500, 'INTERNAL_ERROR', 'サーバーエラーが発生しました')
```

---

## 2. フロントエンド詳細設計

### 2.1 検索フォームコンポーネント
```typescript
// src/components/incidents/SearchForm.tsx
import React, { useState } from 'react';

interface SearchFormProps {
  onSearch: (params: SearchParams) => void;
  onClear: () => void;
}

interface SearchParams {
  keyword?: string;
  assignee?: string;
  status?: string;
  due_date_from?: string;
  due_date_to?: string;
}

const SearchForm: React.FC<SearchFormProps> = ({ onSearch, onClear }) => {
  const [keyword, setKeyword] = useState('');
  const [assignee, setAssignee] = useState('');
  const [status, setStatus] = useState('');
  const [dueDateFrom, setDueDateFrom] = useState('');
  const [dueDateTo, setDueDateTo] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch({
      keyword: keyword || undefined,
      assignee: assignee || undefined,
      status: status || undefined,
      due_date_from: dueDateFrom || undefined,
      due_date_to: dueDateTo || undefined
    });
  };

  const handleClear = () => {
    setKeyword('');
    setAssignee('');
    setStatus('');
    setDueDateFrom('');
    setDueDateTo('');
    onClear();
  };

  return (
    <form onSubmit={handleSubmit} className="bg-gray-50 p-4 rounded-lg mb-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <input
          type="text"
          placeholder="キーワード"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          className="px-3 py-2 border rounded"
        />
        <input
          type="text"
          placeholder="担当者"
          value={assignee}
          onChange={(e) => setAssignee(e.target.value)}
          className="px-3 py-2 border rounded"
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-3 py-2 border rounded"
        >
          <option value="">全て</option>
          <option value="open">未完了</option>
          <option value="closed">完了</option>
        </select>
        <input
          type="date"
          placeholder="期日（開始）"
          value={dueDateFrom}
          onChange={(e) => setDueDateFrom(e.target.value)}
          className="px-3 py-2 border rounded"
        />
        <input
          type="date"
          placeholder="期日（終了）"
          value={dueDateTo}
          onChange={(e) => setDueDateTo(e.target.value)}
          className="px-3 py-2 border rounded"
        />
      </div>
      <div className="mt-4 flex gap-2">
        <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded">
          検索
        </button>
        <button type="button" onClick={handleClear} className="px-4 py-2 bg-gray-300 rounded">
          クリア
        </button>
      </div>
    </form>
  );
};

export default SearchForm;
```

### 2.2 API関数
```typescript
// src/api/incidents.ts に追加
export const searchIncidents = async (params: SearchParams, page = 1, limit = 20) => {
  const queryParams = new URLSearchParams({
    page: page.toString(),
    limit: limit.toString(),
    ...Object.fromEntries(
      Object.entries(params).filter(([_, v]) => v !== undefined)
    )
  });
  
  return apiClient.get(`/incidents/search?${queryParams}`);
};
```

---

## 3. テスト設計

### 3.1 バックエンドテスト
```python
# lambda/tests/test_search.py
def test_search_by_keyword():
    event = {
        'queryStringParameters': {'keyword': 'エラー'},
        'requestContext': {'authorizer': {'claims': {'cognito:groups': ['User']}}}
    }
    response = search_incidents(event)
    assert response['statusCode'] == 200

def test_search_by_status():
    event = {
        'queryStringParameters': {'status': 'open'},
        'requestContext': {'authorizer': {'claims': {'cognito:groups': ['User']}}}
    }
    response = search_incidents(event)
    assert response['statusCode'] == 200
```

---

## 4. パフォーマンス最適化

### 4.1 キャッシュ戦略
- 検索条件をlocalStorageに保存
- 同じ検索条件の場合はキャッシュから取得

### 4.2 将来のGSI設計
```hcl
# データ量増加時
global_secondary_index {
  name            = "StatusIndex"
  hash_key        = "status"
  range_key       = "due_date"
  projection_type = "ALL"
}
```
