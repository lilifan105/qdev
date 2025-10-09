import React from 'react';
import { Incident } from '../../types/incident';
import './IncidentDetail.css';

interface IncidentDetailProps {
  incident: Incident;
}

function IncidentDetail({ incident }: IncidentDetailProps) {
  return (
    <div className="detail-content">
      <div className="detail-row">
        <label>ID</label>
        <div>{incident.incident_id}</div>
      </div>
      <div className="detail-row">
        <label>タイトル</label>
        <div>{incident.title}</div>
      </div>
      <div className="detail-row">
        <label>担当者</label>
        <div>{incident.assignee}</div>
      </div>
      <div className="detail-row">
        <label>期日</label>
        <div>{incident.due_date}</div>
      </div>
      <div className="detail-row">
        <label>ステータス</label>
        <div>
          <span className={`status-badge ${incident.status}`}>
            {incident.status === 'open' ? '未完了' : '完了'}
          </span>
        </div>
      </div>
      {incident.completed_date && (
        <div className="detail-row">
          <label>完了日</label>
          <div>{incident.completed_date}</div>
        </div>
      )}
      <div className="detail-row">
        <label>内容</label>
        <div className="content-text">{incident.content}</div>
      </div>
      <div className="detail-row">
        <label>登録日時</label>
        <div>{new Date(incident.created_at).toLocaleString('ja-JP')}</div>
      </div>
      <div className="detail-row">
        <label>更新日時</label>
        <div>{new Date(incident.updated_at).toLocaleString('ja-JP')}</div>
      </div>
    </div>
  );
}

export default IncidentDetail;
