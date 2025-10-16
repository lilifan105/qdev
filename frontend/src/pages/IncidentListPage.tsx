import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getIncidents, searchIncidents } from '../api/incidents';
import Loading from '../components/common/Loading';
import Pagination from '../components/common/Pagination';
import IncidentTable from '../components/incidents/IncidentTable';
import ReadOnlyBanner from '../components/ReadOnlyBanner';
import { usePermission } from '../hooks/usePermission';
import { Incident } from '../types/incident';

function IncidentListPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [keyword, setKeyword] = useState('');
  const [assignee, setAssignee] = useState('');
  const [status, setStatus] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const navigate = useNavigate();
  const { canCreate } = usePermission();

  useEffect(() => {
    fetchIncidents();
  }, [currentPage]);

  const fetchIncidents = async () => {
    try {
      setLoading(true);
      const response = await getIncidents(currentPage, 10);
      const data = response.data.data || response.data;
      setIncidents(data.incidents);
      setTotalPages(data.pagination.total_pages);
      setError(null);
    } catch (err) {
      setError('データの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async () => {
    try {
      setLoading(true);
      setCurrentPage(1);
      const response = await searchIncidents({ keyword, assignee, status, page: 1, limit: 10 });
      const data = response.data.data || response.data;
      setIncidents(data.incidents);
      setTotalPages(data.pagination.total_pages);
      setError(null);
    } catch (err) {
      setError('検索に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setKeyword('');
    setAssignee('');
    setStatus('');
    setCurrentPage(1);
    fetchIncidents();
  };

  if (loading) return <Loading />;
  if (error) return <div className="text-center text-red-600 py-8">{error}</div>;

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <ReadOnlyBanner />
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-gray-900">インシデント一覧</h1>
        <div className="flex gap-2">
          <button 
            onClick={() => setShowSearch(!showSearch)}
            className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors font-medium"
          >
            {showSearch ? '検索を閉じる' : '検索'}
          </button>
          {canCreate && (
            <button 
              onClick={() => navigate('/incidents/new')}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              新規作成
            </button>
          )}
        </div>
      </div>

      {showSearch && (
        <div className="mb-6 p-4 bg-gray-50 rounded-lg">
          <div className="grid grid-cols-3 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">キーワード</label>
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="タイトルまたは内容"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">担当者</label>
              <input
                type="text"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                placeholder="担当者名"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">ステータス</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">すべて</option>
                <option value="open">未完了</option>
                <option value="closed">完了</option>
              </select>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleSearch}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              検索
            </button>
            <button
              onClick={handleClear}
              className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 transition-colors font-medium"
            >
              クリア
            </button>
          </div>
        </div>
      )}

      <IncidentTable 
        incidents={incidents}
        onRowClick={(id) => navigate(`/incidents/${id}`)}
        onEdit={(id) => navigate(`/incidents/${id}/edit`)}
      />

      <Pagination 
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
      />
    </div>
  );
}

export default IncidentListPage;
