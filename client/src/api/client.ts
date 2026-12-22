import axios from 'axios';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('ar-studio-token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('ar-studio-token');
      // HashRouter: routes live in the hash
      if (window.location.hash.startsWith('#/admin') && !window.location.hash.includes('/login')) {
        window.location.hash = '#/admin/login';
      }
    }
    return Promise.reject(error);
  },
);

export default apiClient;
