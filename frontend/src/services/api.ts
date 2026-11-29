import axios from 'axios';
import { mockJourneys } from '../features/journeys/mockService';
import type { Journey, CaseIntelligence, ReviewLanguage } from '../features/journeys/model';

export const isJourneyDemo = import.meta.env.VITE_JOURNEY_MODE !== 'live';
const api = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL?.trim() || '/api', withCredentials: true, timeout: 60_000 });
// Companion demo routes use the selected persona; private workspace routes use a session.
api.interceptors.request.use((config) => {
  if (config.url?.startsWith('/workspace/')) return config;
  try {
    const profile = JSON.parse(localStorage.getItem('finsahayak_user') || 'null');
    if (typeof profile?.email === 'string') config.headers['X-User-Email'] = profile.email;
  } catch { /* use the seeded demo persona */ }
  return config;
});
api.interceptors.response.use((response) => response, (error) => {
  const detail = error.response?.data?.detail;
  const message = typeof detail === 'string' ? detail
    : error.code === 'ECONNABORTED' ? 'The request took too long. Refresh your case before retrying an upload.'
    : error.response ? 'Please check your input and try again.' : 'Unable to connect. Please retry.';
  error.message = message;
  return Promise.reject(error);
});
export default api;

export interface User { id: string; name: string; email: string }
export const accountApi = {
  me: async () => (await api.get<User>('/workspace/me')).data,
  login: async (email: string, password: string) => (await api.post<User>('/workspace/login', { email, password })).data,
  signup: async (name: string, email: string, password: string) => (await api.post<User>('/workspace/signup', { name, email, password })).data,
  logout: async () => { await api.post('/workspace/logout'); },
  ask: async (message: string, caseId?: string) =>
    (await api.post<{ answer: string; mode: string }>('/workspace/copilot', { message, caseId })).data,
};
const path = (id: string) => '/workspace/cases/' + encodeURIComponent(id);
export const documentApi = {
  match: async (id: string, file: File) => {
    const form = new FormData(); form.append('file', file);
    return (await api.post<Journey>(path(id) + '/documents', form)).data;
  },
};
export const intelligenceApi = {
  get: async (id: string, language: ReviewLanguage) =>
    (await api.get<CaseIntelligence>(path(id) + '/intelligence', { params: { language } })).data,
  analyze: async (id: string, language: ReviewLanguage) =>
    (await api.post<CaseIntelligence>(path(id) + '/intelligence', { language })).data,
};
const remote: typeof mockJourneys = {
  list: async () => (await api.get<Journey[]>('/workspace/cases')).data,
  get: async (id) => (await api.get<Journey>(path(id))).data,
  create: async (input, progress) => {
    const form = new FormData();
    form.append('kind', input.kind);
    form.append('providerRequest', input.providerRequest);
    if (input.document) form.append('document', input.document);
    progress(0);
    return (await api.post<Journey>('/workspace/cases', form)).data;
  },
  upload: async (id, requirementId, file) => {
    const form = new FormData();
    form.append('file', file);
    return (await api.post<Journey>(path(id) + '/requirements/' + encodeURIComponent(requirementId) + '/evidence', form)).data;
  },
  submit: async (id) => (await api.post<Journey>(path(id) + '/submit')).data,
  verify: async () => { throw new Error('Replace the document with clearer evidence to complete this check.'); },
};
export const journeyApi = isJourneyDemo ? mockJourneys : remote;
