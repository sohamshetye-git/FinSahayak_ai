import { validateDemoEvidence } from './demoEvidence';
import { analysisEvents, event, journeyKinds, sampleRequirements, seedJourneys } from './mockData';
import { summarize } from './model';
import type { CreateJourneyInput, Journey } from './model';

function storageKey() {
  try {
    const profile = JSON.parse(localStorage.getItem('finsahayak_user') || 'null');
    return 'finsahayak.requirement-journeys.v1.' + (profile?.email || 'demo@finsahayak.in').toLowerCase();
  } catch { return 'finsahayak.requirement-journeys.v1.demo@finsahayak.in'; }
}
const fileUrls = new Map<string, string>();
let cache: Journey[] | undefined;

function read(): Journey[] {
  if (cache) return cache;
  try {
    const stored = localStorage.getItem(storageKey()) ||
      (storageKey().endsWith('demo@finsahayak.in') ? localStorage.getItem('finsahayak.requirement-journeys.v1') : null);
    if (stored) cache = (JSON.parse(stored) as Journey[]).map((journey) => ({
      ...journey,
      requirements: journey.requirements.map((item) =>
        item.evidence && item.confidence === null && item.canVerify === undefined ? {
          ...item, status: 'review', canVerify: false,
          explanation: 'This attachment predates content checks. Replace it with matching evidence to verify it.',
        } : item),
    }));
  } catch {
    // Use the sample journeys when browser storage is unavailable.
  }
  return cache ??= seedJourneys();
}

function save(journeys: Journey[]) {
  cache = journeys;
  try {
    localStorage.setItem(storageKey(), JSON.stringify(journeys));
  } catch {
    // Keep the demo usable with in-memory storage.
  }
}

function keepPreview(key: string, file: File) {
  const previous = fileUrls.get(key);
  if (previous) URL.revokeObjectURL(previous);
  fileUrls.set(key, URL.createObjectURL(file));
}

function previews(journey: Journey): Journey {
  return {
    ...journey,
    requestDocument: journey.requestDocument && {
      ...journey.requestDocument,
      url: fileUrls.get(journey.id + '/request'),
    },
    requirements: journey.requirements.map((item) => ({
      ...item,
      evidence: item.evidence && { ...item.evidence, url: fileUrls.get(journey.id + '/' + item.id) },
    })),
  };
}

function pause() {
  return new Promise<void>((resolve) => setTimeout(resolve, 330));
}

function update(journeyId: string, change: (journey: Journey) => Journey) {
  const journeys = read();
  const current = journeys.find((item) => item.id === journeyId);
  if (!current) throw new Error('Journey not found.');
  const updated = change(current);
  save(journeys.map((item) => item.id === journeyId ? updated : item));
  return previews(updated);
}

export const mockJourneys = {
  async list() { return read().map(previews); },

  async get(id: string) {
    const journey = read().find((item) => item.id === id);
    if (!journey) throw new Error('Journey not found.');
    return previews(journey);
  },

  async create(input: CreateJourneyInput, progress: (stage: number) => void) {
    const request = input.providerRequest.trim();
    if (!request && !input.document) throw new Error('Enter a request or attach a document.');
    const id = crypto.randomUUID();
    const sample = journeyKinds[input.kind];
    progress(0);
    await pause();
    progress(1);
    const requirements = sampleRequirements(input.kind);
    await pause();
    progress(2);
    if (input.document) keepPreview(id + '/request', input.document);
    await pause();
    progress(3);
    const uploaded = event(input.document ? 'Request uploaded' : 'Request entered',
      input.document?.name ?? 'Provider request text saved.');
    const requestDocument = input.document && {
      name: input.document.name, summary: 'Original request attachment. The demo uses the selected sample checklist.',
    };
    await pause();
    progress(4);
    const journey: Journey = {
      id, kind: input.kind, title: sample.title, providerRequest: request,
      requestDocument, requirements, expectedTotal: input.kind === 'payments' ? 1800 : undefined,
      timeline: [uploaded, ...analysisEvents(requirements)],
    };
    await pause();
    save([journey, ...read()]);
    return previews(journey);
  },

  async upload(journeyId: string, requirementId: string, file: File) {
    const journey = read().find((entry) => entry.id === journeyId);
    const requirement = journey?.requirements.find((entry) => entry.id === requirementId);
    if (!journey || !requirement) throw new Error('Requirement not found.');
    await validateDemoEvidence(journey.kind, requirement, file);

    return update(journeyId, (current) => {
      const item = current.requirements.find((entry) => entry.id === requirementId);
      if (!item) throw new Error('Requirement not found.');
      keepPreview(journeyId + '/' + requirementId, file);
      return {
        ...current,
        submittedAt: undefined,
        requirements: current.requirements.map((requirement) => requirement.id === item.id ? {
          ...requirement, status: 'review', confidence: null, canVerify: true,
          explanation: 'The document matches the demo content checks. Review it before confirming.',
          evidence: { name: file.name, summary: 'Customer attachment for ' + item.title + '.' },
        } : requirement),
        timeline: [...current.timeline, event('Customer action', file.name + (item.evidence ? ' replaced the evidence for ' : ' attached for ') + item.title + '.')],
      };
    });
  },

  async submit(journeyId: string) {
    return update(journeyId, (journey) => {
      if (!summarize(journey).ready) throw new Error('Verify all requirements before submitting.');
      if (journey.submittedAt) return journey;
      const submission = event('Demo submitted', 'All requirements were verified. Submission recorded in this workspace.');
      return {
        ...journey, submittedAt: submission.at,
        timeline: [...journey.timeline, submission],
      };
    });
  },

  async verify(journeyId: string, requirementId: string) {
    return update(journeyId, (journey) => {
      const item = journey.requirements.find((requirement) => requirement.id === requirementId);
      if (item?.status !== 'review' || !item.canVerify || !item.evidence) {
        throw new Error('Attach evidence for review before verifying.');
      }
      return {
        ...journey,
        requirements: journey.requirements.map((requirement) => requirement.id === item.id ? {
          ...requirement, status: 'completed', canVerify: false, explanation: 'Confirmed by the customer during demo review.',
        } : requirement),
        timeline: [...journey.timeline, event('Verification result', item.title + ' marked verified after review.')],
      };
    });
  },
};
