import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getIncident } from '../api/incidents';
import { Incident } from '../types/incident';
import Loading from '../components/common/Loading';
import IncidentDetail from '../components/incidents/IncidentDetail';

function IncidentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [incident, setIncident] = useState<Incident | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchIncident();
  }, [id]);

  const fetchIncident = async () => {
    if (!id) return;
    try {
      setLoading(true);
      const response = await getIncident(id);
      const data = response.data.data || response.data;
      setIncident(data);
      setError(null);
    } catch (err) {
      setError('データの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <Loading />;
  if (error) return <div className="text-center text-red-600 py-8">{error}</div>;
  if (!incident) return <div className="text-center text-gray-600 py-8">データが見つかりません</div>;

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-gray-900">インシデント詳細</h1>
        <div className="flex gap-3">
          <button 
            onClick={() => navigate('/incidents')}
            className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
          >
            戻る
          </button>
          <button 
            onClick={() => navigate(`/incidents/${id}/edit`)}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            編集
          </button>
        </div>
      </div>

      <IncidentDetail incident={incident} />
    </div>
  );
}

export default IncidentDetailPage;
