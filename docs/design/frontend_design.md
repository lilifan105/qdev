# フロントエンド詳細設計

## 1. 技術スタック

- React 18
- TypeScript 5.0
- React Router v6
- Axios（API通信）
- CSS Modules

---

## 2. コンポーネント構成

### 2.1 コンポーネントツリー
```
App
├── Header
├── Router
│   ├── IncidentListPage
│   │   ├── IncidentTable
│   │   └── Pagination
│   ├── IncidentDetailPage
│   │   └── IncidentDetail
│   ├── IncidentCreatePage
│   │   └── IncidentForm
│   └── IncidentEditPage
│       └── IncidentForm
├── Toast
└── Loading
```

---

## 3. コンポーネント詳細

### 3.1 共通コンポーネント

**Header**
```
責務: ヘッダー表示、ナビゲーション
Props: なし
State: なし
```

**Toast**
```
責務: 通知メッセージ表示
Props: message, type (success/error)
State: isVisible
```

**Loading**
```
責務: ローディングスピナー表示
Props: isLoading
State: なし
```

**Pagination**
```
責務: ページネーション制御
Props: currentPage, totalPages, onPageChange
State: なし
```

### 3.2 画面コンポーネント

**IncidentListPage**
```
責務: 一覧画面の制御
State: incidents[], currentPage, totalPages, loading, error
API: GET /incidents
```

**IncidentDetailPage**
```
責務: 詳細画面の制御
State: incident, loading, error
API: GET /incidents/:id
```

**IncidentCreatePage**
```
責務: 登録画面の制御
State: loading, error
API: POST /incidents
```

**IncidentEditPage**
```
責務: 編集画面の制御
State: incident, loading, error
API: GET /incidents/:id, PUT /incidents/:id, DELETE /incidents/:id
```

### 3.3 フォームコンポーネント

**IncidentForm**
```
責務: インシデント入力フォーム
Props: initialData, onSubmit, onCancel, mode (create/edit)
State: formData, errors
バリデーション: クライアント側で実施
```

**IncidentTable**
```
責務: インシデント一覧テーブル表示
Props: incidents[], onRowClick, onEdit
State: なし
```

---

## 4. 状態管理

### 4.1 状態管理方式
- React Hooks（useState, useEffect）
- Context API（第三段階で認証状態管理）

### 4.2 各画面の状態

**一覧画面**
```javascript
{
  incidents: [],
  currentPage: 1,
  totalPages: 0,
  loading: false,
  error: null
}
```

**詳細画面**
```javascript
{
  incident: null,
  loading: false,
  error: null
}
```

**登録・編集画面**
```javascript
{
  formData: {
    title: '',
    assignee: '',
    due_date: '',
    content: '',
    status: 'open',
    completed_date: ''
  },
  errors: {},
  loading: false
}
```

---

## 5. ルーティング設計

```javascript
<Routes>
  <Route path="/" element={<Navigate to="/incidents" />} />
  <Route path="/incidents" element={<IncidentListPage />} />
  <Route path="/incidents/new" element={<IncidentCreatePage />} />
  <Route path="/incidents/:id" element={<IncidentDetailPage />} />
  <Route path="/incidents/:id/edit" element={<IncidentEditPage />} />
  <Route path="*" element={<NotFoundPage />} />
</Routes>
```

---

## 6. API通信設計

### 6.1 API クライアント
```typescript
// api/client.ts
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' }
});
```

### 6.2 API関数
```typescript
// api/incidents.ts
import { Incident, IncidentFormData, PaginationData } from '../types/incident';

export const getIncidents = (page = 1, limit = 20) => 
  apiClient.get<{ data: { incidents: Incident[]; pagination: PaginationData } }>(`/incidents?page=${page}&limit=${limit}`);

export const getIncident = (id: string) => 
  apiClient.get<{ data: Incident }>(`/incidents/${id}`);

export const createIncident = (data: IncidentFormData) => 
  apiClient.post('/incidents', data);

export const updateIncident = (id: string, data: IncidentFormData) => 
  apiClient.put(`/incidents/${id}`, data);

export const deleteIncident = (id: string) => 
  apiClient.delete(`/incidents/${id}`);
```

---

## 7. バリデーション

### 7.1 クライアント側バリデーション
```typescript
const validateForm = (formData: IncidentFormData): Record<string, string> => {
  const errors: Record<string, string> = {};
  
  if (!formData.title || formData.title.length > 100) {
    errors.title = 'タイトルは1-100文字で入力してください';
  }
  
  if (!formData.assignee) {
    errors.assignee = '担当者は必須です';
  }
  
  if (!formData.due_date) {
    errors.due_date = '期日は必須です';
  }
  
  if (!formData.content || formData.content.length > 5000) {
    errors.content = '内容は1-5000文字で入力してください';
  }
  
  return errors;
};
```

---

## 8. エラーハンドリング

### 8.1 エラー表示
- API エラー: Toast通知
- バリデーションエラー: フォーム下部に表示
- ネットワークエラー: エラーダイアログ

### 8.2 エラーメッセージ
```typescript
const ERROR_MESSAGES: Record<string, string> = {
  NETWORK_ERROR: 'ネットワークエラーが発生しました',
  NOT_FOUND: 'データが見つかりません',
  SERVER_ERROR: 'サーバーエラーが発生しました',
  VALIDATION_ERROR: '入力内容を確認してください'
};
```

---

## 9. ディレクトリ構造

```
src/
├── components/
│   ├── common/
│   │   ├── Header.tsx
│   │   ├── Header.css
│   │   ├── Loading.tsx
│   │   ├── Loading.css
│   │   ├── Pagination.tsx
│   │   └── Pagination.css
│   └── incidents/
│       ├── IncidentTable.tsx
│       ├── IncidentTable.css
│       ├── IncidentForm.tsx
│       ├── IncidentForm.css
│       ├── IncidentDetail.tsx
│       └── IncidentDetail.css
├── pages/
│   ├── IncidentListPage.tsx
│   ├── IncidentListPage.css
│   ├── IncidentDetailPage.tsx
│   ├── IncidentDetailPage.css
│   ├── IncidentCreatePage.tsx
│   ├── IncidentEditPage.tsx
│   └── IncidentFormPage.css
├── api/
│   ├── client.ts
│   └── incidents.ts
├── types/
│   └── incident.ts
├── App.tsx
├── App.css
├── index.tsx
├── index.css
└── react-app-env.d.ts
```

---

## 10. スタイリング方針

### 10.1 CSS設計
- CSS Modules使用
- BEM命名規則
- レスポンシブ対応は将来実装

### 10.2 カラーパレット
```
Primary: #1976d2
Success: #4caf50
Error: #f44336
Warning: #ff9800
Background: #f5f5f5
Text: #333333
```
