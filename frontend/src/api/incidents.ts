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
  return apiClient.get(`/incidents?page=${page}&limit=${limit}`);
};

export const getIncident = (id: string) => {
  if (USE_MOCK) {
    const incident = mockData.find(i => i.incident_id === id);
    if (!incident) return Promise.reject(new Error('Not found'));
    return Promise.resolve({ data: { data: incident } });
  }
  return apiClient.get(`/incidents/${id}`);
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

export const searchIncidents = (params: {
  keyword?: string;
  assignee?: string;
  status?: string;
  due_date_from?: string;
  due_date_to?: string;
  page?: number;
  limit?: number;
}) => {
  if (USE_MOCK) {
    let filtered = [...mockData];
    if (params.keyword) {
      filtered = filtered.filter(i => 
        i.title.includes(params.keyword!) || i.content.includes(params.keyword!)
      );
    }
    if (params.assignee) {
      filtered = filtered.filter(i => i.assignee === params.assignee);
    }
    if (params.status) {
      filtered = filtered.filter(i => i.status === params.status);
    }
    const page = params.page || 1;
    const limit = params.limit || 20;
    const start = (page - 1) * limit;
    const end = start + limit;
    return Promise.resolve({
      data: {
        data: {
          incidents: filtered.slice(start, end),
          pagination: {
            current_page: page,
            total_pages: Math.ceil(filtered.length / limit),
            total_count: filtered.length,
            limit
          }
        }
      }
    });
  }
  const queryParams = new URLSearchParams();
  if (params.keyword) queryParams.append('keyword', params.keyword);
  if (params.assignee) queryParams.append('assignee', params.assignee);
  if (params.status) queryParams.append('status', params.status);
  if (params.due_date_from) queryParams.append('due_date_from', params.due_date_from);
  if (params.due_date_to) queryParams.append('due_date_to', params.due_date_to);
  if (params.page) queryParams.append('page', params.page.toString());
  if (params.limit) queryParams.append('limit', params.limit.toString());
  return apiClient.get(`/incidents/search?${queryParams.toString()}`);
}
