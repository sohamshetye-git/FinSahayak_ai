import axios from 'axios';
import type { CreateJourneyInput, Journey } from '../features/journeys/model';
import { mockJourneys } from '../features/journeys/mockService';

const baseURL = import.meta.env.VITE_API_BASE_URL?.trim();

const api = axios.create({ baseURL: baseURL || 'http://localhost:8000/api' });
export default api;

export const isJourneyDemo = !baseURL || import.meta.env.VITE_JOURNEY_MODE === 'mock';

function journeyPath(id: string) {
  return '/requirement-journeys/' + encodeURIComponent(id);
}

const requirementApi = axios.create({ baseURL, timeout: 60_000 });

const remoteJourneys: typeof mockJourneys = {
  async list() {
    return (await requirementApi.get<Journey[]>('/requirement-journeys')).data;
  },

  async get(id) {
    return (await requirementApi.get<Journey>(journeyPath(id))).data;
  },

  async create(input: CreateJourneyInput, progress) {
    const form = new FormData();
    form.append('kind', input.kind);
    form.append('providerRequest', input.providerRequest);
    if (input.document) form.append('document', input.document);
    progress(0);
    return (await requirementApi.post<Journey>('/requirement-journeys', form)).data;
  },

  async upload(journeyId, requirementId, file) {
    const form = new FormData();
    form.append('file', file);
    return (await requirementApi.post<Journey>(
      journeyPath(journeyId) + '/requirements/' + encodeURIComponent(requirementId) + '/evidence', form,
    )).data;
  },

  async submit(journeyId) {
    return (await requirementApi.post<Journey>(journeyPath(journeyId) + '/submit')).data;
  },

  async verify(journeyId, requirementId) {
    return (await requirementApi.post<Journey>(
      journeyPath(journeyId) + '/requirements/' + encodeURIComponent(requirementId) + '/verify',
    )).data;
  },
};

export const journeyApi = isJourneyDemo ? mockJourneys : remoteJourneys;
