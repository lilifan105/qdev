import { apiClient } from './client';

export const getAnalytics = async () => {
  return apiClient.get('/analytics/dashboard');
};
