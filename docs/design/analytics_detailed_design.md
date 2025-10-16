# 分析・可視化機能 詳細設計書

## 1. Lambda関数詳細設計

### 1.1 分析データ集計関数
```python
# lambda/analytics/lambda_function.py
from datetime import datetime, timedelta
from collections import defaultdict

def lambda_handler(event, context):
    auth = AuthContext(event)
    role = get_user_role(auth.claims)
    
    # 管理者チェック
    if role != Role.ADMIN:
        return error_response(403, 'FORBIDDEN', '管理者のみアクセス可能です')
    
    # 全インシデント取得
    response = table.scan()
    incidents = response.get('Items', [])
    
    # 集計処理
    analytics_data = {
        'summary': calculate_summary(incidents),
        'weekly_counts': calculate_weekly_counts(incidents),
        'status_distribution': calculate_status_distribution(incidents),
        'assignee_stats': calculate_assignee_stats(incidents),
        'overdue_incidents': get_overdue_incidents(incidents)
    }
    
    return success_response(analytics_data)

def calculate_summary(incidents):
    """サマリー統計"""
    today = datetime.now().date()
    
    return {
        'total_count': len(incidents),
        'open_count': sum(1 for i in incidents if i['status'] == 'open'),
        'closed_count': sum(1 for i in incidents if i['status'] == 'closed'),
        'overdue_count': sum(1 for i in incidents 
                            if i['status'] == 'open' and i['due_date'] < str(today))
    }

def calculate_weekly_counts(incidents):
    """週別登録数"""
    weekly_data = defaultdict(int)
    
    for incident in incidents:
        created_at = datetime.fromisoformat(incident['created_at'].replace('Z', '+00:00'))
        week_key = created_at.strftime('%Y-W%W')
        weekly_data[week_key] += 1
    
    # 過去12週分
    result = []
    today = datetime.now()
    for i in range(12):
        week_date = today - timedelta(weeks=i)
        week_key = week_date.strftime('%Y-W%W')
        result.append({
            'week': week_key,
            'count': weekly_data.get(week_key, 0)
        })
    
    return list(reversed(result))

def calculate_status_distribution(incidents):
    """ステータス別分布"""
    return {
        'open': sum(1 for i in incidents if i['status'] == 'open'),
        'closed': sum(1 for i in incidents if i['status'] == 'closed')
    }

def calculate_assignee_stats(incidents):
    """担当者別統計"""
    assignee_data = defaultdict(lambda: {'total': 0, 'completed': 0})
    
    for incident in incidents:
        assignee = incident['assignee']
        assignee_data[assignee]['total'] += 1
        if incident['status'] == 'closed':
            assignee_data[assignee]['completed'] += 1
    
    # 完了率計算
    result = []
    for assignee, data in assignee_data.items():
        completion_rate = (data['completed'] / data['total'] * 100) if data['total'] > 0 else 0
        result.append({
            'assignee': assignee,
            'total': data['total'],
            'completed': data['completed'],
            'completion_rate': round(completion_rate, 1)
        })
    
    # 総数でソート（上位10名）
    result.sort(key=lambda x: x['total'], reverse=True)
    return result[:10]

def get_overdue_incidents(incidents):
    """期限超過インシデント"""
    today = datetime.now().date()
    overdue = []
    
    for incident in incidents:
        if incident['status'] == 'open' and incident['due_date'] < str(today):
            due_date = datetime.strptime(incident['due_date'], '%Y-%m-%d').date()
            days_overdue = (today - due_date).days
            
            overdue.append({
                'incident_id': incident['incident_id'],
                'title': incident['title'],
                'assignee': incident['assignee'],
                'due_date': incident['due_date'],
                'days_overdue': days_overdue
            })
    
    # 超過日数でソート
    overdue.sort(key=lambda x: x['days_overdue'], reverse=True)
    return overdue[:20]
```

---

## 2. フロントエンド詳細設計

### 2.1 ダッシュボードページ
```typescript
// src/pages/AnalyticsPage.tsx
import React, { useEffect, useState } from 'react';
import { getAnalytics } from '../api/analytics';
import { Bar, Pie } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

const AnalyticsPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    try {
      const response = await getAnalytics();
      setData(response.data.data);
    } catch (error) {
      console.error('Failed to fetch analytics', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div>Loading...</div>;
  if (!data) return <div>データがありません</div>;

  const weeklyChartData = {
    labels: data.weekly_counts.map((w: any) => w.week),
    datasets: [{
      label: 'インシデント登録数',
      data: data.weekly_counts.map((w: any) => w.count),
      backgroundColor: 'rgba(59, 130, 246, 0.5)'
    }]
  };

  const statusChartData = {
    labels: ['未完了', '完了'],
    datasets: [{
      data: [data.status_distribution.open, data.status_distribution.closed],
      backgroundColor: ['rgba(251, 191, 36, 0.5)', 'rgba(34, 197, 94, 0.5)']
    }]
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">分析ダッシュボード</h1>
      
      {/* サマリーカード */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-lg shadow">
          <div className="text-gray-500 text-sm">総数</div>
          <div className="text-3xl font-bold">{data.summary.total_count}</div>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <div className="text-gray-500 text-sm">未完了</div>
          <div className="text-3xl font-bold text-yellow-600">{data.summary.open_count}</div>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <div className="text-gray-500 text-sm">完了</div>
          <div className="text-3xl font-bold text-green-600">{data.summary.closed_count}</div>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <div className="text-gray-500 text-sm">期限超過</div>
          <div className="text-3xl font-bold text-red-600">{data.summary.overdue_count}</div>
        </div>
      </div>

      {/* グラフ */}
      <div className="grid grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-bold mb-4">週別登録数</h2>
          <Bar data={weeklyChartData} />
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-bold mb-4">ステータス分布</h2>
          <Pie data={statusChartData} />
        </div>
      </div>

      {/* 期限超過一覧 */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-xl font-bold mb-4">期限超過インシデント</h2>
        <table className="min-w-full">
          <thead>
            <tr>
              <th className="text-left">タイトル</th>
              <th className="text-left">担当者</th>
              <th className="text-left">期日</th>
              <th className="text-left">超過日数</th>
            </tr>
          </thead>
          <tbody>
            {data.overdue_incidents.map((incident: any) => (
              <tr key={incident.incident_id}>
                <td>{incident.title}</td>
                <td>{incident.assignee}</td>
                <td>{incident.due_date}</td>
                <td className="text-red-600">{incident.days_overdue}日</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AnalyticsPage;
```

### 2.2 API関数
```typescript
// src/api/analytics.ts
import { apiClient } from './client';

export const getAnalytics = async (period = 'week') => {
  return apiClient.get(`/analytics/dashboard?period=${period}`);
};
```

---

## 3. Terraform設定

### 3.1 Lambda関数
```hcl
# terraform/modules/lambda/analytics.tf
resource "aws_lambda_function" "analytics" {
  filename      = data.archive_file.analytics_zip.output_path
  function_name = "${var.environment}-analytics"
  role          = aws_iam_role.lambda_role.arn
  handler       = "lambda_function.lambda_handler"
  runtime       = "python3.12"
  timeout       = 30
  memory_size   = 512

  environment {
    variables = {
      TABLE_NAME = var.table_name
    }
  }
}
```

### 3.2 API Gateway統合
```hcl
resource "aws_api_gateway_resource" "analytics" {
  rest_api_id = aws_api_gateway_rest_api.main.id
  parent_id   = aws_api_gateway_rest_api.main.root_resource_id
  path_part   = "analytics"
}

resource "aws_api_gateway_resource" "dashboard" {
  rest_api_id = aws_api_gateway_rest_api.main.id
  parent_id   = aws_api_gateway_resource.analytics.id
  path_part   = "dashboard"
}

resource "aws_api_gateway_method" "dashboard_get" {
  rest_api_id   = aws_api_gateway_rest_api.main.id
  resource_id   = aws_api_gateway_resource.dashboard.id
  http_method   = "GET"
  authorization = "COGNITO_USER_POOLS"
  authorizer_id = aws_api_gateway_authorizer.cognito.id
}
```

---

## 4. パッケージ追加

### 4.1 フロントエンド
```json
// frontend/package.json に追加
{
  "dependencies": {
    "chart.js": "^4.4.0",
    "react-chartjs-2": "^5.2.0"
  }
}
```
