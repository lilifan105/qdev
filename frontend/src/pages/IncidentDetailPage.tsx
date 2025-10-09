import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getIncident } from '../api/incidents';
import { Incident } from '../types/incident';
import Loading from '../components/common/Loading';
import IncidentDetail from '../components/incidents/IncidentDetail';
import './IncidentDetailPage.css';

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
      setIncident(response.data.data);
      setError(null);
    } catch (err) {
      setError('データの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <Loading />;
  if (error) return <div className="error">{error}</div>;
  if (!incident) return <div>データが見つかりません</div>;

  return (
    <div className="incident-detail-page">
      <div className="page-header">
        <h1>インシデント詳細</h1>
        <div className="button-group">
          <button className="btn-secondary" onClick={() => navigate('/incidents')}>
            戻る
          </button>
          <button className="btn-primary" onClick={() => navigate(`/incidents/${id}/edit`)}>
            編集
          </button>
        </div>
      </div>

      <IncidentDetail incident={incident} />
    </div>
  );
}

export default IncidentDetailPage;
