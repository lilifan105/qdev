import React from 'react';
import { IncidentFormData } from '../../types/incident';
import './IncidentForm.css';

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
    <form onSubmit={onSubmit}>
      <div className="form-group">
        <label>タイトル *</label>
        <input
          type="text"
          name="title"
          value={formData.title}
          onChange={onChange}
          maxLength={100}
        />
        {errors.title && <span className="error-text">{errors.title}</span>}
      </div>

      <div className="form-group">
        <label>担当者 *</label>
        <input
          type="text"
          name="assignee"
          value={formData.assignee}
          onChange={onChange}
        />
        {errors.assignee && <span className="error-text">{errors.assignee}</span>}
      </div>

      <div className="form-group">
        <label>期日 *</label>
        <input
          type="date"
          name="due_date"
          value={formData.due_date}
          onChange={onChange}
        />
        {errors.due_date && <span className="error-text">{errors.due_date}</span>}
      </div>

      {mode === 'edit' && (
        <>
          <div className="form-group">
            <label>ステータス *</label>
            <select name="status" value={formData.status} onChange={onChange}>
              <option value="open">未完了</option>
              <option value="closed">完了</option>
            </select>
          </div>

          {formData.status === 'closed' && (
            <div className="form-group">
              <label>完了日 *</label>
              <input
                type="date"
                name="completed_date"
                value={formData.completed_date}
                onChange={onChange}
              />
              {errors.completed_date && <span className="error-text">{errors.completed_date}</span>}
            </div>
          )}
        </>
      )}

      <div className="form-group">
        <label>内容 *</label>
        <textarea
          name="content"
          value={formData.content}
          onChange={onChange}
          rows={10}
          maxLength={5000}
        />
        {errors.content && <span className="error-text">{errors.content}</span>}
      </div>

      <div className="button-group">
        {mode === 'edit' && onDelete && (
          <button type="button" className="btn-danger" onClick={onDelete}>
            削除
          </button>
        )}
        {mode === 'edit' && <div style={{flex: 1}}></div>}
        <button type="button" className="btn-secondary" onClick={onCancel}>
          キャンセル
        </button>
        <button type="submit" className="btn-primary" disabled={loading}>
          {loading ? (mode === 'edit' ? '更新中...' : '登録中...') : (mode === 'edit' ? '更新' : '登録')}
        </button>
      </div>
    </form>
  );
}

export default IncidentForm;
