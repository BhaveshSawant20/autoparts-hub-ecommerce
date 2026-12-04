import axios from 'axios';

const rawBaseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const normalizedBaseUrl = rawBaseUrl.trim().replace(/\/+$/, '');

const api = axios.create({
  baseURL: normalizedBaseUrl,
  timeout: 45000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('aph_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
