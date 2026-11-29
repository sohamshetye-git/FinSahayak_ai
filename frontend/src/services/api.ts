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

// Attach dynamic user email header from localStorage if available
api.interceptors.request.use((config) => {
  try {
    const userJson = localStorage.getItem('finsahayak_user');
    if (userJson) {
      const user = JSON.parse(userJson);
      if (user?.email) {
        config.headers['X-User-Email'] = user.email;
      }
    }
  } catch (e) {
    // ignore parse error
  }
  return config;
});

export default api;
