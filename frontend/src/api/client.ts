import axios, { AxiosError } from 'axios';
import AuthTokenManager from '../utils/authToken';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

apiClient.interceptors.request.use(
  async (config) => {
    const idToken = AuthTokenManager.getIdToken();
    if (idToken) {
      config.headers.Authorization = `Bearer ${idToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    if (error.response?.status === 401) {
      AuthTokenManager.clearTokens();
      window.location.href = '/login';
    }
    if (error.response?.status === 403) {
      const errorData = error.response.data as any;
      alert(errorData?.error?.message || 'この操作を実行する権限がありません');
    }
    return Promise.reject(error);
  }
);
