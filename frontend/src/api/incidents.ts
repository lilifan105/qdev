import { apiClient } from './client';
import { Incident, IncidentFormData, PaginationData } from '../types/incident';

export const getIncidents = (page = 1, limit = 20) => {
  return apiClient.get<{ data: { incidents: Incident[]; pagination: PaginationData } }>(`/incidents?page=${page}&limit=${limit}`);
};

export const getIncident = (id: string) => {
  return apiClient.get<{ data: Incident }>(`/incidents/${id}`);
};

export const createIncident = (data: IncidentFormData) => {
  return apiClient.post('/incidents', data);
};

export const updateIncident = (id: string, data: IncidentFormData) => {
  return apiClient.put(`/incidents/${id}`, data);
};

export const deleteIncident = (id: string) => {
  return apiClient.delete(`/incidents/${id}`);
};
