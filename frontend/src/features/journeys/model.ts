export type JourneyKind = 'lending' | 'insurance' | 'payments';
export type EvidenceStatus = 'completed' | 'missing' | 'partial' | 'review' | 'invalid';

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
  extractionConfidence?: number;
  requiredEvidence?: string;
  matchedEvidence?: Evidence[];
  missingInformation?: string;
  recommendedAction?: string;
  issues?: string[];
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
  uploadSummary?: string;
  nextAction?: { title: string; reason: string; requirementId?: string; secondary: string[] };
  preflight?: {
    readiness: 'READY' | 'NOT_READY' | 'NEEDS_HUMAN_REVIEW';
    summary: string;
    completed: number;
    total: number;
    missing: number;
    partial: number;
    invalid: number;
    review: number;
    evidenceStatus: string;
  };
}

export interface CreateJourneyInput {
  kind: JourneyKind;
  providerRequest: string;
  document?: File;
}

export type ReviewLanguage = 'English' | 'Hindi';
export interface ReviewCitation { sourceId: string; quote: string }
export interface CaseIntelligence {
  enabled: boolean;
  language: ReviewLanguage;
  revision: string;
  stale: boolean;
  sources: { id: string; label: string; text: string; url?: string }[];
  report: null | {
    revision: string; generatedAt: string; model: string; language: ReviewLanguage;
    summary: string;
    findings: { title: string; explanation: string; severity: 'attention' | 'review'; citations: ReviewCitation[] }[];
    actions: { requirementId: string; action: string; reason: string; citations: ReviewCitation[] }[];
    draft: { subject: string; body: string; citations: ReviewCitation[] };
  };
}

export const stages = [
  'Reading provider request',
  'Extracting requirements',
  'Analysing documents',
  'Mapping evidence',
  'Checking gaps',
] as const;

export const statusLabels: Record<EvidenceStatus, string> = {
  completed: 'Verified', missing: 'Missing', partial: 'Partial', review: 'Needs review', invalid: 'Invalid',
};

export function summarize(journey: Journey) {
  const result = journey.preflight;
  if (result) {
    const { total, completed, missing, partial, review, invalid } = result;
    return {
      total, completed, missing, partial, review, invalid,
      percent: total ? Math.round(completed / total * 100) : 0,
      unresolved: total - completed,
      ready: result.readiness === 'READY',
    };
  }
  const counts = { completed: 0, missing: 0, partial: 0, review: 0, invalid: 0 };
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
