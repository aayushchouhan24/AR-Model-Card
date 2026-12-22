import axios from 'axios';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
});

export const TOKEN_KEY = 'ar-studio-token';

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(TOKEN_KEY);
      // HashRouter: routes live in the hash
      if (window.location.hash.startsWith('#/dashboard')) window.location.hash = '#/login';
    }
    return Promise.reject(error);
  },
);

/** The API's error message, if any. */
export const apiError = (err: unknown, fallback = 'Something went wrong') =>
  (axios.isAxiosError(err) && err.response?.data?.message) || (err instanceof Error && !axios.isAxiosError(err) ? err.message : fallback);

export default apiClient;
