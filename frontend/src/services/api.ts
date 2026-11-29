import axios from 'axios';
import { mockJourneys } from '../features/journeys/mockService';
import { createRequirementEngine } from './requirementEngine';

const configuredBase = import.meta.env.VITE_API_BASE_URL?.trim();
const baseURL = configuredBase || '/api';

const api = axios.create({
  baseURL,
  timeout: 60_000,
  headers: { 'Content-Type': 'application/json' },
});
export default api;

export const isJourneyDemo = import.meta.env.VITE_JOURNEY_MODE === 'mock'
  || (import.meta.env.VITE_JOURNEY_MODE !== 'live' && !configuredBase);

function unavailable(message: string) {
  return async (): Promise<never> => { throw new Error(message); };
}

const remoteJourneys: typeof mockJourneys = {
  ...createRequirementEngine(baseURL),
  create: unavailable('The connected backend does not support creating new cases from a request.'),
  submit: unavailable('The connected backend does not support submission.'),
  verify: unavailable('The connected backend does not support manual verification.'),
};

export const journeyApi = isJourneyDemo ? mockJourneys : remoteJourneys;
