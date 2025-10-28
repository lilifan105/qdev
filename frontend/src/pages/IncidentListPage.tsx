import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getIncidents, searchIncidents, createIncident, updateIncident, deleteIncident, getIncident } from '../api/incidents';
import Loading from '../components/common/Loading';
import Pagination from '../components/common/Pagination';
import IncidentTable from '../components/incidents/IncidentTable';
import IncidentCard from '../components/incidents/IncidentCard';
import IncidentForm from '../components/incidents/IncidentForm';
import IncidentDetail from '../components/incidents/IncidentDetail';
import ImageUploader from '../components/common/ImageUploader';
import Modal from '../components/common/Modal';
import ReadOnlyBanner from '../components/ReadOnlyBanner';
import { usePermission } from '../hooks/usePermission';
import { useOwnership } from '../hooks/useOwnership';
import { Incident, IncidentFormData } from '../types/incident';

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
  const [showModal, setShowModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [editingIncident, setEditingIncident] = useState<Incident | null>(null);
  const [viewingIncident, setViewingIncident] = useState<Incident | null>(null);
  const [viewMode, setViewMode] = useState<'table' | 'card'>('table');
  const [formData, setFormData] = useState<IncidentFormData>({
    title: '',
    assignee: '',
    due_date: '',
    content: '',
    status: 'open',
    completed_date: '',
    image_urls: []
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const { canCreate } = usePermission();
  const { canEdit } = useOwnership();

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

  const handleCreate = () => {
    setEditingIncident(null);
    setFormData({
      title: '',
      assignee: '',
      due_date: '',
      content: '',
      status: 'open',
      completed_date: '',
      image_urls: []
    });
    setFormErrors({});
    setShowModal(true);
  };

  const handleView = async (id: string) => {
    try {
      const response = await getIncident(id);
      const incident = response.data.data || response.data;
      setViewingIncident(incident);
      setShowDetailModal(true);
    } catch (err) {
      alert('データの取得に失敗しました');
    }
  };

  const handleEdit = async (id: string) => {
    try {
      const response = await getIncident(id);
      const incident = response.data.data || response.data;
      setEditingIncident(incident);
      
      const imageKeys = (incident.image_urls || []).map((url: string) => {
        if (url.startsWith('images/')) return url;
        try {
          const urlObj = new URL(url);
          const path = urlObj.pathname;
          const match = path.match(/\/(images\/.+?)\?/);
          return match ? match[1] : url;
        } catch {
          return url;
        }
      });
      
      setFormData({
        title: incident.title,
        assignee: incident.assignee,
        due_date: incident.due_date,
        content: incident.content,
        status: incident.status,
        completed_date: incident.completed_date || '',
        image_urls: imageKeys
      });
      setFormErrors({});
      setShowDetailModal(false);
      setShowModal(true);
    } catch (err) {
      alert('データの取得に失敗しました');
    }
  };

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const validateForm = () => {
    const errors: Record<string, string> = {};
    if (!formData.title) errors.title = 'タイトルは必須です';
    if (!formData.assignee) errors.assignee = '担当者は必須です';
    if (!formData.due_date) errors.due_date = '期日は必須です';
    if (!formData.content) errors.content = '内容は必須です';
    if (formData.status === 'closed' && !formData.completed_date) {
      errors.completed_date = 'ステータスが完了の場合、完了日は必須です';
    }
    return errors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    try {
      setSubmitting(true);
      if (editingIncident) {
        await updateIncident(editingIncident.incident_id, formData);
      } else {
        await createIncident(formData);
      }
      setShowModal(false);
      fetchIncidents();
    } catch (err) {
      alert(editingIncident ? '更新に失敗しました' : '登録に失敗しました');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!editingIncident || !window.confirm('本当に削除しますか?')) return;
    try {
      await deleteIncident(editingIncident.incident_id);
      setShowModal(false);
      fetchIncidents();
    } catch (err) {
      alert('削除に失敗しました');
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <ReadOnlyBanner />
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-gray-900">インシデント一覧</h1>
        <div className="flex gap-2">
          <div className="flex border border-gray-300 rounded-lg overflow-hidden">
            <button
              onClick={() => setViewMode('table')}
              className={`px-3 py-2 text-sm font-medium transition-colors ${
                viewMode === 'table'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              テーブル
            </button>
            <button
              onClick={() => setViewMode('card')}
              className={`px-3 py-2 text-sm font-medium transition-colors ${
                viewMode === 'card'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              カード
            </button>
          </div>
          <button 
            onClick={() => setShowSearch(!showSearch)}
            className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors font-medium"
          >
            {showSearch ? '検索を閉じる' : '検索'}
          </button>
          {canCreate && (
            <button 
              onClick={handleCreate}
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

      {loading ? (
        <Loading />
      ) : error ? (
        <div className="text-center text-red-600 py-8">{error}</div>
      ) : viewMode === 'table' ? (
        <IncidentTable 
          incidents={incidents}
          onRowClick={handleView}
          onEdit={handleEdit}
        />
      ) : (
        <IncidentCard 
          incidents={incidents}
          onRowClick={handleView}
          onEdit={handleEdit}
        />
      )}

      <Pagination 
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
      />

      <Modal 
        isOpen={showDetailModal}
        onClose={() => setShowDetailModal(false)}
        title="インシデント詳細"
        footer={
          <div className="flex justify-end gap-3">
            <button 
              type="button" 
              onClick={() => setShowDetailModal(false)}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
            >
              閉じる
            </button>
            {viewingIncident && canEdit(viewingIncident) && (
              <button 
                type="button" 
                onClick={() => handleEdit(viewingIncident.incident_id)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                編集
              </button>
            )}
          </div>
        }
      >
        {viewingIncident && (
          <>
            <IncidentDetail incident={viewingIncident} />
            {viewingIncident.image_urls && viewingIncident.image_urls.length > 0 && (
              <div className="mt-6">
                <h2 className="text-xl font-bold text-gray-900 mb-3">添付画像</h2>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {viewingIncident.image_urls.map((url, index) => (
                    <a
                      key={index}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block"
                    >
                      <img
                        src={url}
                        alt={`添付画像 ${index + 1}`}
                        className="w-full h-48 object-cover rounded border hover:opacity-75 transition-opacity cursor-pointer"
                        loading="lazy"
                      />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </Modal>

      <Modal 
        isOpen={showModal} 
        onClose={() => setShowModal(false)}
        title={editingIncident ? 'インシデント編集' : 'インシデント新規作成'}
        footer={
          <div className="flex justify-between items-center">
            {editingIncident && canEdit(editingIncident) && (
              <button 
                type="button" 
                onClick={handleDelete}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium"
              >
                削除
              </button>
            )}
            <div className={`flex gap-3 ${!editingIncident || !canEdit(editingIncident) ? 'ml-auto' : ''}`}>
              <button 
                type="button" 
                onClick={() => setShowModal(false)}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
              >
                キャンセル
              </button>
              <button 
                type="button" 
                onClick={handleSubmit}
                disabled={submitting}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
              >
                {submitting ? (editingIncident ? '更新中...' : '登録中...') : (editingIncident ? '更新' : '登録')}
              </button>
            </div>
          </div>
        }
      >
        <IncidentForm
          formData={formData}
          errors={formErrors}
          onChange={handleFormChange}
          mode={editingIncident ? 'edit' : 'create'}
        />
        <div className="mt-6">
          <ImageUploader
            images={formData.image_urls || []}
            onImagesChange={(images) => setFormData({ ...formData, image_urls: images })}
          />
        </div>
      </Modal>
    </div>
  );
}

export default IncidentListPage;
