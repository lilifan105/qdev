import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getIncidents } from '../api/incidents';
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

  if (loading) return <Loading />;
  if (error) return <div className="text-center text-red-600 py-8">{error}</div>;

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <ReadOnlyBanner />
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-gray-900">インシデント一覧</h1>
        {canCreate && (
          <button 
            onClick={() => navigate('/incidents/new')}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            新規作成
          </button>
        )}
      </div>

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
