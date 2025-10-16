import React from 'react';
import { Incident } from '../../types/incident';

interface IncidentDetailProps {
  incident: Incident;
}

function IncidentDetail({ incident }: IncidentDetailProps) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-medium text-gray-500 mb-1">ID</label>
          <p className="text-gray-900">{incident.incident_id}</p>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-500 mb-1">ステータス</label>
          <span className={`inline-flex px-3 py-1 text-sm font-semibold rounded-full ${
            incident.status === 'open' 
              ? 'bg-yellow-100 text-yellow-800' 
              : 'bg-green-100 text-green-800'
          }`}>
            {incident.status === 'open' ? '未完了' : '完了'}
          </span>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-500 mb-1">タイトル</label>
        <p className="text-lg font-semibold text-gray-900">{incident.title}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-medium text-gray-500 mb-1">担当者</label>
          <p className="text-gray-900">{incident.assignee_name || incident.assignee}</p>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-500 mb-1">期日</label>
          <p className="text-gray-900">{incident.due_date}</p>
        </div>
      </div>

      {incident.completed_date && (
        <div>
          <label className="block text-sm font-medium text-gray-500 mb-1">完了日</label>
          <p className="text-gray-900">{incident.completed_date}</p>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-gray-500 mb-1">内容</label>
        <p className="text-gray-900 whitespace-pre-wrap bg-gray-50 p-4 rounded-lg">{incident.content}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t">
        <div>
          <label className="block text-sm font-medium text-gray-500 mb-1">登録日時</label>
          <p className="text-gray-900">{new Date(incident.created_at).toLocaleString('ja-JP')}</p>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-500 mb-1">更新日時</label>
          <p className="text-gray-900">{new Date(incident.updated_at).toLocaleString('ja-JP')}</p>
        </div>
      </div>
    </div>
  );
}

export default IncidentDetail;
