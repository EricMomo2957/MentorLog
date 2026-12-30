import axios from 'axios';

export const BACKEND_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');
export const API_BASE_URL = `${BACKEND_URL}/api`;

export const getFullImageUrl = (path?: string) => {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${BACKEND_URL}${cleanPath}`;
};

const api = axios.create({
  baseURL: API_BASE_URL,
});

// Track slow cloud cold-start requests (e.g., Render free-tier wakeup > 4s)
let activeRequests = 0;
let wakeTimer: ReturnType<typeof setTimeout> | null = null;
let wakeBannerShown = false;

const emitWakeState = (waking: boolean) => {
  if (typeof window === 'undefined') return;
  if (wakeBannerShown === waking) return;
  wakeBannerShown = waking;
  window.dispatchEvent(new CustomEvent('mentorlog_server_waking', { detail: { waking } }));
};

const onRequestStart = () => {
  activeRequests++;
  if (activeRequests === 1 && !wakeTimer) {
    wakeTimer = setTimeout(() => {
      if (activeRequests > 0) emitWakeState(true);
    }, 4000);
  }
};

const onRequestEnd = () => {
  activeRequests = Math.max(0, activeRequests - 1);
  if (activeRequests === 0) {
    if (wakeTimer) {
      clearTimeout(wakeTimer);
      wakeTimer = null;
    }
    emitWakeState(false);
  }
};

api.interceptors.request.use((config) => {
  onRequestStart();
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  onRequestEnd();
  return Promise.reject(error);
});

api.interceptors.response.use(
  (response) => {
    onRequestEnd();
    return response;
  },
  (error) => {
    onRequestEnd();
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('userId');

      const publicPaths = ['/login', '/register', '/forgot-password', '/'];
      if (!publicPaths.includes(window.location.pathname)) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
