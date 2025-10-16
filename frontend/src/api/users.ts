import { apiClient } from './client';

export const searchUsers = async (query: string = '', limit: number = 20) => {
  return apiClient.get(`/users/search?q=${encodeURIComponent(query)}&limit=${limit}`);
};
