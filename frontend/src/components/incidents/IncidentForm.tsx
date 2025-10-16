import React from 'react';
import { IncidentFormData } from '../../types/incident';
import UserSelect from '../common/UserSelect';

interface IncidentFormProps {
  formData: IncidentFormData;
  errors: Record<string, string>;
  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
  mode: 'create' | 'edit';
}

function IncidentForm({ formData, errors, onChange, mode }: IncidentFormProps) {
  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">タイトル *</label>
        <input
          type="text"
          name="title"
          value={formData.title}
          onChange={onChange}
          maxLength={100}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        {errors.title && <p className="mt-1 text-sm text-red-600">{errors.title}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">担当者 *</label>
        <UserSelect
          value={formData.assignee}
          onChange={(val) => onChange({ target: { name: 'assignee', value: val } } as any)}
          error={errors.assignee}
        />
        {errors.assignee && <p className="mt-1 text-sm text-red-600">{errors.assignee}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">期日 *</label>
        <input
          type="date"
          name="due_date"
          value={formData.due_date}
          onChange={onChange}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        {errors.due_date && <p className="mt-1 text-sm text-red-600">{errors.due_date}</p>}
      </div>

      {mode === 'edit' && (
        <>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">ステータス *</label>
            <select 
              name="status" 
              value={formData.status} 
              onChange={onChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="open">未完了</option>
              <option value="closed">完了</option>
            </select>
          </div>

          {formData.status === 'closed' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">完了日 *</label>
              <input
                type="date"
                name="completed_date"
                value={formData.completed_date}
                onChange={onChange}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              {errors.completed_date && <p className="mt-1 text-sm text-red-600">{errors.completed_date}</p>}
            </div>
          )}
        </>
      )}

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">内容 *</label>
        <textarea
          name="content"
          value={formData.content}
          onChange={onChange}
          rows={10}
          maxLength={5000}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        {errors.content && <p className="mt-1 text-sm text-red-600">{errors.content}</p>}
      </div>
    </div>
  );
}

export default IncidentForm;
