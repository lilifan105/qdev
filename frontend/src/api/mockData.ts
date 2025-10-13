import { Incident } from '../types/incident';

const generateMockIncidents = (): Incident[] => {
  const titles = [
    'システムログイン障害', 'データベース接続エラー', 'API レスポンス遅延', 'メール送信失敗',
    'セキュリティパッチ適用', 'サーバーメモリ不足', 'ネットワーク遅延', 'バックアップ失敗',
    'SSL証明書期限切れ', 'ディスク容量不足', 'アプリケーションクラッシュ', 'ログ出力エラー',
    'キャッシュクリア必要', 'パフォーマンス劣化', 'セッションタイムアウト', 'ファイルアップロード失敗',
    'データ同期エラー', 'バッチ処理遅延', 'API認証エラー', 'レポート生成失敗'
  ];
  const assignees = ['山田太郎', '佐藤花子', '鈴木一郎', '田中美咲', '高橋健太', '伊藤次郎', '渡辺愛', '中村誠'];
  const statuses: ('open' | 'closed')[] = ['open', 'closed'];
  
  const incidents: Incident[] = [];
  
  for (let i = 0; i < 50; i++) {
    const status = statuses[Math.floor(Math.random() * statuses.length)];
    const createdDate = new Date(2024, 0, Math.floor(Math.random() * 30) + 1);
    
    incidents.push({
      incident_id: `550e8400-e29b-41d4-a716-${String(i).padStart(12, '0')}`,
      title: titles[i % titles.length] + ` #${i + 1}`,
      assignee: assignees[Math.floor(Math.random() * assignees.length)],
      due_date: `2024-${String(Math.floor(Math.random() * 12) + 1).padStart(2, '0')}-${String(Math.floor(Math.random() * 28) + 1).padStart(2, '0')}`,
      status,
      completed_date: status === 'closed' ? `2024-01-${String(Math.floor(Math.random() * 28) + 1).padStart(2, '0')}` : undefined,
      content: `インシデント #${i + 1} の詳細内容です。調査と対応が必要です。`,
      created_at: createdDate.toISOString(),
      updated_at: new Date(createdDate.getTime() + Math.random() * 86400000).toISOString()
    });
  }
  
  return incidents;
};

export const mockIncidents: Incident[] = generateMockIncidents();
