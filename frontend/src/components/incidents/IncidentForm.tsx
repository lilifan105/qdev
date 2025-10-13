import React from 'react';
import { IncidentFormData } from '../../types/incident';

interface IncidentFormProps {
  formData: IncidentFormData;
  errors: Record<string, string>;
  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
  onDelete?: () => void;
  mode: 'create' | 'edit';
  loading: boolean;
}

function IncidentForm({ formData, errors, onChange, onSubmit, onCancel, onDelete, mode, loading }: IncidentFormProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-6">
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
        <input
          type="text"
          name="assignee"
          value={formData.assignee}
          onChange={onChange}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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

      <div className="flex justify-between items-center pt-6 border-t">
        {mode === 'edit' && onDelete && (
          <button 
            type="button" 
            onClick={onDelete}
            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium"
          >
            削除
          </button>
        )}
        <div className={`flex gap-3 ${mode === 'create' ? 'ml-auto' : ''}`}>
          <button 
            type="button" 
            onClick={onCancel}
            className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
          >
            キャンセル
          </button>
          <button 
            type="submit" 
            disabled={loading}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
          >
            {loading ? (mode === 'edit' ? '更新中...' : '登録中...') : (mode === 'edit' ? '更新' : '登録')}
          </button>
        </div>
      </div>
    </form>
  );
}

export default IncidentForm;
