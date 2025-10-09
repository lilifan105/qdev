import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getIncidents } from '../api/incidents';
import { Incident } from '../types/incident';
import Loading from '../components/common/Loading';
import IncidentTable from '../components/incidents/IncidentTable';
import Pagination from '../components/common/Pagination';
import './IncidentListPage.css';

function IncidentListPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    fetchIncidents();
  }, [currentPage]);

  const fetchIncidents = async () => {
    try {
      setLoading(true);
      const response = await getIncidents(currentPage, 20);
      setIncidents(response.data.data.incidents);
      setTotalPages(response.data.data.pagination.total_pages);
      setError(null);
    } catch (err) {
      setError('データの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <Loading />;
  if (error) return <div className="error">{error}</div>;

  return (
    <div className="incident-list-page">
      <div className="page-header">
        <h1>インシデント一覧</h1>
        <button className="btn-primary" onClick={() => navigate('/incidents/new')}>
          新規作成
        </button>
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
