import { apiClient } from './client';
import { Incident, IncidentFormData, PaginationData } from '../types/incident';
import { mockIncidents } from './mockData';

const USE_MOCK = !process.env.REACT_APP_API_URL;

let mockData = [...mockIncidents];

export const getIncidents = (page = 1, limit = 20) => {
  if (USE_MOCK) {
    const start = (page - 1) * limit;
    const end = start + limit;
    const incidents = mockData.slice(start, end);
    return Promise.resolve({
      data: {
        data: {
          incidents,
          pagination: {
            current_page: page,
            total_pages: Math.ceil(mockData.length / limit),
            total_count: mockData.length,
            limit
          }
        }
      }
    });
  }
  return apiClient.get<{ data: { incidents: Incident[]; pagination: PaginationData } }>(`/incidents?page=${page}&limit=${limit}`);
};

export const getIncident = (id: string) => {
  if (USE_MOCK) {
    const incident = mockData.find(i => i.incident_id === id);
    if (!incident) return Promise.reject(new Error('Not found'));
    return Promise.resolve({ data: { data: incident } });
  }
  return apiClient.get<{ data: Incident }>(`/incidents/${id}`);
};

export const createIncident = (data: IncidentFormData) => {
  if (USE_MOCK) {
    const newIncident: Incident = {
      incident_id: `550e8400-e29b-41d4-a716-${Date.now()}`,
      ...data,
      status: 'open',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    mockData.unshift(newIncident);
    return Promise.resolve({ data: { data: newIncident } });
  }
  return apiClient.post('/incidents', data);
};

export const updateIncident = (id: string, data: IncidentFormData) => {
  if (USE_MOCK) {
    const index = mockData.findIndex(i => i.incident_id === id);
    if (index === -1) return Promise.reject(new Error('Not found'));
    mockData[index] = {
      ...mockData[index],
      ...data,
      updated_at: new Date().toISOString()
    };
    return Promise.resolve({ data: { data: mockData[index] } });
  }
  return apiClient.put(`/incidents/${id}`, data);
};

export const deleteIncident = (id: string) => {
  if (USE_MOCK) {
    mockData = mockData.filter(i => i.incident_id !== id);
    return Promise.resolve({ data: { message: 'Deleted' } });
  }
  return apiClient.delete(`/incidents/${id}`);
};
