import axios from 'axios';

const api = axios.create({
  baseURL: (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, ''),
  headers: { 'Content-Type': 'application/json' },
});

function getErrorMessage(error) {
  const detail = error.response?.data?.detail;
  if (Array.isArray(detail)) {
    return detail.map(item => item.msg || JSON.stringify(item)).join(', ');
  }
  if (typeof detail === 'string') return detail;
  if (detail) return JSON.stringify(detail);
  return error.message || 'An unexpected request error occurred';
}

export const authApi = {
  register: data => api.post('/user/register-user', data).then(response => response.data),
  login: data => api.post('/user/login-user', data).then(response => response.data),
};

export const projectsApi = {
  list: () => api.get('/project/all-projects').then(response => response.data),
  get: id => api.get(`/project/get-project/${encodeURIComponent(id)}`).then(response => response.data),
  create: data => api.post('/project/add-project', data).then(response => response.data),
  update: (id, data) => api.put(`/project/update-project/${encodeURIComponent(id)}`, data).then(response => response.data),
  remove: id => api.delete(`/project/delete-project/${encodeURIComponent(id)}`).then(response => response.data),
  restore: id => api.post(`/project/restore-project/${encodeURIComponent(id)}`).then(response => response.data),
};

export const promptsApi = {
  list: projectId => api.get('/prompt/all-prompts', {
    params: projectId ? { project_id: projectId } : undefined,
  }).then(response => response.data),
  get: id => api.get(`/prompt/get-prompt/${encodeURIComponent(id)}`).then(response => response.data),
  latest: () => api.get('/prompt/get-latest-prompt').then(response => response.data),
  create: data => api.post('/prompt/upload-prompt', data).then(response => response.data),
  update: (id, data) => api.put(`/prompt/update-prompt/${encodeURIComponent(id)}`, data).then(response => response.data),
  remove: id => api.delete(`/prompt/delete-prompt/${encodeURIComponent(id)}`).then(response => response.data),
  restore: id => api.post(`/prompt/restore-prompt/${encodeURIComponent(id)}`).then(response => response.data),
};

export { getErrorMessage };
