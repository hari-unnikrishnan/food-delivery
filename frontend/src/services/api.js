import axios from 'axios';

const API_BASE_URL = import.meta.env.DEV
  ? '/api'
  : import.meta.env.VITE_API_BASE_URL;

if (!API_BASE_URL) {
  throw new Error('VITE_API_BASE_URL must be set to the deployed API URL ending in /api.');
}

const getToken = (key) => localStorage.getItem(key) || sessionStorage.getItem(key);

const clearAuthStorage = () => {
  ['zc_access', 'zc_refresh', 'zc_user'].forEach((k) => {
    localStorage.removeItem(k);
    sessionStorage.removeItem(k);
  });
};

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = getToken('zc_access');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      const refresh = getToken('zc_refresh');
      if (refresh) {
        try {
          const { data } = await axios.post(`${API_BASE_URL}/auth/token/refresh/`, { refresh });
          const storage = localStorage.getItem('zc_refresh') ? localStorage : sessionStorage;
          storage.setItem('zc_access', data.access);
          original.headers.Authorization = `Bearer ${data.access}`;
          return api(original);
        } catch {
          clearAuthStorage();
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
