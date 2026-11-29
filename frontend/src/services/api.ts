import axios from 'axios';

// Priority 3: Replace hardcoded localhost API URLs with configurable VITE_API_BASE_URL
const apiBaseUrl = (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:8000/api';

const api = axios.create({
  baseURL: apiBaseUrl,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

export default api;
