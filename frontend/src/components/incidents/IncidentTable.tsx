import React from 'react';
import { Incident } from '../../types/incident';
import { useOwnership } from '../../hooks/useOwnership';

interface IncidentTableProps {
  incidents: Incident[];
  onRowClick: (id: string) => void;
  onEdit: (id: string) => void;
}

function IncidentTable({ incidents, onRowClick, onEdit }: IncidentTableProps) {
  const { canEdit } = useOwnership();
  
  return (
    <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 rounded-lg">
      <table className="min-w-full divide-y divide-gray-300 bg-white">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">タイトル</th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">担当者</th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">期日</th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ステータス</th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">操作</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200">
          {incidents.map((incident) => (
            <tr 
              key={incident.incident_id} 
              onClick={() => onRowClick(incident.incident_id)}
              className="hover:bg-gray-50 cursor-pointer transition-colors"
            >
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                {incident.incident_id.substring(0, 8)}
              </td>
              <td className="px-6 py-4 text-sm font-medium text-gray-900">
                {incident.title}
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                {incident.assignee_name || incident.assignee}
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                {incident.due_date}
              </td>
              <td className="px-6 py-4 whitespace-nowrap">
                <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                  incident.status === 'open' 
                    ? 'bg-yellow-100 text-yellow-800' 
                    : 'bg-green-100 text-green-800'
                }`}>
                  {incident.status === 'open' ? '未完了' : '完了'}
                </span>
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm">
                {canEdit(incident) && (
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit(incident.incident_id);
                    }}
                    className="text-blue-600 hover:text-blue-900 font-medium"
                  >
                    編集
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default IncidentTable;
