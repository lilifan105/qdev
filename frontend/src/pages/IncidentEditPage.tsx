import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getIncident, updateIncident, deleteIncident } from '../api/incidents';
import { IncidentFormData } from '../types/incident';
import Loading from '../components/common/Loading';
import IncidentForm from '../components/incidents/IncidentForm';
import ImageUploader from '../components/common/ImageUploader';

function IncidentEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [formData, setFormData] = useState<IncidentFormData>({
    title: '',
    assignee: '',
    due_date: '',
    content: '',
    status: 'open',
    completed_date: '',
    image_urls: []
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchIncident();
  }, [id]);

  const fetchIncident = async () => {
    if (!id) return;
    try {
      const response = await getIncident(id);
      const incident = response.data.data || response.data;
      
      // 署名付きURLからS3キーを抽出（編集用）
      const imageKeys = (incident.image_urls || []).map((url: string) => {
        if (url.startsWith('images/')) {
          return url; // 既にS3キー
        }
        // 署名付きURLからS3キーを抽出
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
    } catch (err) {
      alert('データの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.title) newErrors.title = 'タイトルは必須です';
    if (!formData.assignee) newErrors.assignee = '担当者は必須です';
    if (!formData.due_date) newErrors.due_date = '期日は必須です';
    if (!formData.content) newErrors.content = '内容は必須です';
    if (formData.status === 'closed' && !formData.completed_date) {
      newErrors.completed_date = 'ステータスが完了の場合、完了日は必須です';
    }
    return newErrors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors = validate();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    if (!id) return;
    try {
      setSubmitting(true);
      await updateIncident(id, formData);
      navigate('/incidents');
    } catch (err) {
      alert('更新に失敗しました');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('本当に削除しますか?')) return;

    if (!id) return;
    try {
      await deleteIncident(id);
      navigate('/incidents');
    } catch (err) {
      alert('削除に失敗しました');
    }
  };

  if (loading) return <Loading />;

  return (
    <div className="bg-white rounded-lg shadow-md p-6 max-w-3xl mx-auto">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">インシデント編集</h1>
      <IncidentForm
        formData={formData}
        errors={errors}
        onChange={handleChange}
        onSubmit={handleSubmit}
        onCancel={() => navigate(`/incidents/${id}`)}
        onDelete={handleDelete}
        mode="edit"
        loading={submitting}
      />
      <div className="mt-6">
        <ImageUploader
          images={formData.image_urls || []}
          onImagesChange={(images) => setFormData({ ...formData, image_urls: images })}
        />
      </div>
    </div>
  );
}

export default IncidentEditPage;
