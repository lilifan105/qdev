import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createIncident } from '../api/incidents';
import { IncidentFormData } from '../types/incident';
import IncidentForm from '../components/incidents/IncidentForm';
import ImageUploader from '../components/common/ImageUploader';

function IncidentCreatePage() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState<IncidentFormData>({
    title: '',
    assignee: '',
    due_date: '',
    content: '',
    image_urls: []
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.title) newErrors.title = 'タイトルは必須です';
    if (formData.title.length > 100) newErrors.title = 'タイトルは100文字以内です';
    if (!formData.assignee) newErrors.assignee = '担当者は必須です';
    if (!formData.due_date) newErrors.due_date = '期日は必須です';
    if (!formData.content) newErrors.content = '内容は必須です';
    if (formData.content.length > 5000) newErrors.content = '内容は5000文字以内です';
    return newErrors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors = validate();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      setLoading(true);
      await createIncident(formData);
      navigate('/incidents');
    } catch (err) {
      alert('登録に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6 max-w-3xl mx-auto">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">インシデント登録</h1>
      <IncidentForm
        formData={formData}
        errors={errors}
        onChange={handleChange}
        onSubmit={handleSubmit}
        onCancel={() => navigate('/incidents')}
        mode="create"
        loading={loading}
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

export default IncidentCreatePage;
