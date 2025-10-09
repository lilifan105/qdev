import React from 'react';
import { Incident } from '../../types/incident';
import './IncidentTable.css';

interface IncidentTableProps {
  incidents: Incident[];
  onRowClick: (id: string) => void;
  onEdit: (id: string) => void;
}

function IncidentTable({ incidents, onRowClick, onEdit }: IncidentTableProps) {
  return (
    <table className="incident-table">
      <thead>
        <tr>
          <th>ID</th>
          <th>タイトル</th>
          <th>担当者</th>
          <th>期日</th>
          <th>ステータス</th>
          <th>操作</th>
        </tr>
      </thead>
      <tbody>
        {incidents.map((incident) => (
          <tr key={incident.incident_id} onClick={() => onRowClick(incident.incident_id)}>
            <td>{incident.incident_id.substring(0, 8)}</td>
            <td>{incident.title}</td>
            <td>{incident.assignee}</td>
            <td>{incident.due_date}</td>
            <td>
              <span className={`status-badge ${incident.status}`}>
                {incident.status === 'open' ? '未完了' : '完了'}
              </span>
            </td>
            <td>
              <button 
                className="btn-small" 
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(incident.incident_id);
                }}
              >
                編集
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default IncidentTable;
