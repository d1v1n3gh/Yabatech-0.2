import axios from 'axios';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('cbt_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// An expired/invalid token while logged in -> log the user out everywhere
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && localStorage.getItem('cbt_token')) {
      window.dispatchEvent(new Event('cbt:logout'));
    }
    return Promise.reject(err);
  }
);

export const errMsg = (err) =>
  err?.response?.data?.message || (err?.message === 'Network Error' ? 'Cannot reach the server. Check your connection.' : err?.message) || 'Something went wrong';

export default api;
