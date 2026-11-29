export type JourneyKind = 'lending' | 'insurance' | 'payments';
export type EvidenceStatus = 'completed' | 'missing' | 'partial' | 'review';

export interface Evidence {
  name: string;
  summary: string;
  url?: string;
}

export interface Requirement {
  id: string;
  title: string;
  detail: string;
  status: EvidenceStatus;
  explanation: string;
  confidence: number | null;
  canVerify?: boolean;
  evidence?: Evidence;
  expectedAmount?: number;
  recordedAmount?: number;
}

export interface JourneyEvent {
  id: string;
  title: string;
  detail: string;
  at: string;
}

export interface Journey {
  id: string;
  kind: JourneyKind;
  title: string;
  providerRequest: string;
  requestDocument?: Evidence;
  requirements: Requirement[];
  timeline: JourneyEvent[];
  expectedTotal?: number;
  submittedAt?: string;
}

export interface CreateJourneyInput {
  kind: JourneyKind;
  providerRequest: string;
  document?: File;
}

export const stages = [
  'Reading provider request',
  'Extracting requirements',
  'Analysing documents',
  'Mapping evidence',
  'Checking gaps',
] as const;

export const statusLabels: Record<EvidenceStatus, string> = {
  completed: 'Verified', missing: 'Missing', partial: 'Partial', review: 'Needs review',
};

export function summarize(journey: Journey) {
  const counts = { completed: 0, missing: 0, partial: 0, review: 0 };
  for (const requirement of journey.requirements) counts[requirement.status]++;
  const total = journey.requirements.length;
  return {
    ...counts, total,
    percent: total ? Math.round(counts.completed / total * 100) : 0,
    unresolved: total - counts.completed,
    ready: total > 0 && counts.completed === total,
  };
}

export function nextRequirement(journey: Journey) {
  return journey.requirements.find((item) => item.status === 'missing')
    ?? journey.requirements.find((item) => item.status !== 'completed');
}
