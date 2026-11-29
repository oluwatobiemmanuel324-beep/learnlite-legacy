import axios from 'axios';

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 30000, // 30 seconds to handle cold-start database or network delays without premature 504
  headers: {
    'Content-Type': 'application/json',
  },
});

// Automatically attach JWT token if it exists
API.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

/**
 * Global 401/403 interceptor — clears stale credentials and forces
 * the React auth state to reset so the Login screen re-renders.
 */
API.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    if (status === 401 || status === 403) {
      const token = localStorage.getItem('token');
      // Only force-logout if we actually had a token (avoid loop on login page)
      if (token) {
        console.warn(`[Auth] Received ${status} — clearing session and reloading.`);
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.replace('/');
      }
    }
    return Promise.reject(error);
  },
);

export default API;
