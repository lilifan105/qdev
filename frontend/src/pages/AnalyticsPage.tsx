import React, { useEffect, useState } from 'react';
import { getAnalytics } from '../api/analytics';

interface AnalyticsData {
  summary: {
    total_count: number;
    open_count: number;
    closed_count: number;
    overdue_count: number;
  };
  weekly_counts: Array<{ week: string; count: number }>;
  status_distribution: { open: number; closed: number };
  assignee_stats: Array<{
    assignee: string;
    total: number;
    completed: number;
    completion_rate: number;
  }>;
  overdue_incidents: Array<{
    incident_id: string;
    title: string;
    assignee: string;
    due_date: string;
    days_overdue: number;
  }>;
}

const AnalyticsPage: React.FC = () => {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    try {
      const response = await getAnalytics();
      setData(response.data.data);
    } catch (err: any) {
      setError(err.response?.data?.message || '分析データの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="p-8">読み込み中...</div>;
  if (error) return <div className="p-8 text-red-600">{error}</div>;
  if (!data) return <div className="p-8">データがありません</div>;

  return (
    <div className="p-8 space-y-6">
      <h1 className="text-3xl font-bold">分析ダッシュボード</h1>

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

      <div className="grid grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-bold mb-4">週別登録数</h2>
          <div className="space-y-2">
            {data.weekly_counts.map((item) => (
              <div key={item.week} className="flex justify-between items-center">
                <span className="text-sm">{item.week}</span>
                <div className="flex items-center gap-2">
                  <div className="w-32 bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-blue-500 h-2 rounded-full"
                      style={{ width: `${(item.count / Math.max(...data.weekly_counts.map(w => w.count))) * 100}%` }}
                    />
                  </div>
                  <span className="text-sm font-semibold w-8 text-right">{item.count}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-bold mb-4">担当者別統計</h2>
          <div className="overflow-auto max-h-96">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2">担当者</th>
                  <th className="text-right py-2">総数</th>
                  <th className="text-right py-2">完了</th>
                  <th className="text-right py-2">完了率</th>
                </tr>
              </thead>
              <tbody>
                {data.assignee_stats.map((stat) => (
                  <tr key={stat.assignee} className="border-b">
                    <td className="py-2">{stat.assignee}</td>
                    <td className="text-right">{stat.total}</td>
                    <td className="text-right">{stat.completed}</td>
                    <td className="text-right">{stat.completion_rate}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-xl font-bold mb-4">期限超過インシデント</h2>
        <div className="overflow-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="text-left py-2">タイトル</th>
                <th className="text-left py-2">担当者</th>
                <th className="text-left py-2">期日</th>
                <th className="text-right py-2">超過日数</th>
              </tr>
            </thead>
            <tbody>
              {data.overdue_incidents.map((incident) => (
                <tr key={incident.incident_id} className="border-b hover:bg-gray-50">
                  <td className="py-2">{incident.title}</td>
                  <td>{incident.assignee}</td>
                  <td>{incident.due_date}</td>
                  <td className="text-right text-red-600 font-semibold">{incident.days_overdue}日</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AnalyticsPage;
