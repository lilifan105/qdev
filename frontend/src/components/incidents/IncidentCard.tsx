import React from 'react';
import { Incident } from '../../types/incident';
import { useOwnership } from '../../hooks/useOwnership';

interface IncidentCardProps {
  incidents: Incident[];
  onRowClick: (id: string) => void;
  onEdit: (id: string) => void;
}

function IncidentCard({ incidents, onRowClick, onEdit }: IncidentCardProps) {
  const { canEdit } = useOwnership();
  
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {incidents.map((incident) => (
        <div
          key={incident.incident_id}
          onClick={() => onRowClick(incident.incident_id)}
          className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-lg cursor-pointer transition-shadow"
        >
          <div className="flex justify-between items-start mb-3">
            <h3 className="text-lg font-semibold text-gray-900 flex-1 mr-2">{incident.title}</h3>
            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full whitespace-nowrap ${
              incident.status === 'open' 
                ? 'bg-yellow-100 text-yellow-800' 
                : 'bg-green-100 text-green-800'
            }`}>
              {incident.status === 'open' ? '未完了' : '完了'}
            </span>
          </div>
          
          <div className="space-y-2 text-sm text-gray-600">
            <div className="flex items-center">
              <span className="font-medium w-16">担当者:</span>
              <span>{incident.assignee_name || incident.assignee}</span>
            </div>
            <div className="flex items-center">
              <span className="font-medium w-16">期日:</span>
              <span>{incident.due_date}</span>
            </div>
            <div className="flex items-center">
              <span className="font-medium w-16">ID:</span>
              <span className="text-gray-400">{incident.incident_id.substring(0, 8)}</span>
            </div>
          </div>
          
          {canEdit(incident) && (
            <div className="mt-4 pt-3 border-t border-gray-200">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(incident.incident_id);
                }}
                className="text-blue-600 hover:text-blue-900 font-medium text-sm"
              >
                編集
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default IncidentCard;
