import axios from 'axios';

const apiClient = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// ── Request interceptor: attach stored JWT ──────────────────────────────────
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ── Response interceptor: turn HTTP errors into readable messages ───────────
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status: number | undefined = error.response?.status;
    const serverMsg: string | undefined = error.response?.data?.message;

    let readable: string;
    if (!status) {
      readable = 'Network error — the server may be unreachable.';
    } else if (status === 400) {
      readable = serverMsg || 'Bad request — check the data you submitted.';
    } else if (status === 401) {
      readable = serverMsg || 'Unauthorized — please log in again.';
    } else if (status === 403) {
      readable = serverMsg || 'Access denied.';
    } else if (status === 404) {
      readable = serverMsg || 'Not found.';
    } else if (status === 409) {
      readable = serverMsg || 'Conflict — this record already exists.';
    } else if (status >= 500) {
      readable = serverMsg || 'Server error — please try again.';
    } else {
      readable = serverMsg || `Unexpected error (HTTP ${status}).`;
    }

    if (error.response) {
      error.response.data = { ...(error.response.data ?? {}), message: readable };
    }

    return Promise.reject(error);
  }
);

export default apiClient;
