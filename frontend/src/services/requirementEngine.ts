import axios from 'axios';
import type { Journey, JourneyKind, Requirement } from '../features/journeys/model';

type EngineKind = 'insurance_claim' | 'loan_application' | 'payment_dispute';
type EngineStatus = 'SATISFIED' | 'PARTIALLY_SATISFIED' | 'MISSING' | 'INVALID' | 'NEEDS_REVIEW';
type Readiness = 'READY' | 'NOT_READY' | 'NEEDS_HUMAN_REVIEW';

interface EngineCase {
  journey_type: EngineKind;
  title: string;
  provider_request_text: string;
  requirements: { id: string; name: string; description: string; required_document?: string; required_information: string[]; date_or_period?: string; amount?: number }[];
  evidence: { document_id: string; file_name: string; document_type: string; document_period?: string; validation_flags?: string[] }[];
}

interface EngineMatch {
  requirement_id: string;
  status: EngineStatus;
  evidence_references: string[];
  match_explanation: string;
  matching_confidence?: number;
  extraction_confidence?: number;
  confidence?: number;
  exact_missing_information?: string;
  recommended_next_action: string;
  unresolved_issues: string[];
}

interface EnginePreflight {
  readiness_status: Readiness;
  total_requirements: number;
  completed_requirements: number;
  missing_requirements: number;
  invalid_requirements: number;
  partial_requirements: number;
  needs_review_requirements: number;
  evidence_verification_status: string;
  summary_explanation: string;
  next_best_action: { primary_action: string; reason: string; target_requirement_id?: string; secondary_actions: string[] };
  requirement_matches: EngineMatch[];
}

interface UploadResult {
  success: boolean;
  uploaded_file: string;
  extracted_type: string;
  summary: string;
}

const kinds: Record<EngineKind, JourneyKind> = {
  insurance_claim: 'insurance', loan_application: 'lending', payment_dispute: 'payments',
};
const statuses: Record<EngineStatus, Requirement['status']> = {
  SATISFIED: 'completed', PARTIALLY_SATISFIED: 'partial', MISSING: 'missing',
  INVALID: 'invalid', NEEDS_REVIEW: 'review',
};

const seededCases = ['case_b_lending', 'case_a_insurance', 'case_c_payment'];
export const liveEvidenceTypes = '.pdf,.png,.jpg,.jpeg,.txt';

function casePath(id: string) {
  if (!seededCases.includes(id)) throw new Error('This case is unavailable on the connected backend. Open a backend case from the dashboard.');
  return '/requirement-engine/cases/' + encodeURIComponent(id);
}

function plainLanguage(text: string): string {
  return text.replace(/\bnet_pay\b/g, 'take-home pay').replace(/\bsalary_credits\b/g, 'salary deposits');
}

function describeError(error: unknown): Error {
  if (!axios.isAxiosError(error)) return error instanceof Error ? error : new Error('The request failed.');
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return new Error('The backend took too long to respond. Refresh the case before retrying an upload.');
  }
  if (!error.response) return new Error('Backend unavailable. Check the connection and try again.');
  const detail = error.response.data?.detail;
  return new Error(typeof detail === 'string' ? detail : 'The backend rejected the request (HTTP ' + error.response.status + ').');
}

export function createRequirementEngine(baseURL: string) {
  const client = axios.create({ baseURL, timeout: 60_000 });

  async function get(id: string): Promise<Journey> {
    try {
      const path = casePath(id);
      const [{ data: record }, { data: result }] = await Promise.all([
        client.get<EngineCase>(path), client.post<EnginePreflight>(path + '/preflight'),
      ]);
      const matches = new Map(result.requirement_matches.map((match) => [match.requirement_id, match]));
      const requirements = record.requirements.map((item): Requirement => {
        const match = matches.get(item.id);
        if (!match || !statuses[match.status]) throw new Error('The backend did not return a supported match for ' + item.name + '.');
        const evidence = match.evidence_references.map((reference) => {
          const doc = record.evidence.find((entry) => entry.document_id === reference || entry.file_name === reference);
          return {
            name: doc?.file_name ?? reference,
            summary: doc ? [doc.document_type.replace(/_/g, ' '), doc.document_period, ...(doc.validation_flags ?? [])].filter(Boolean).join(' · ') : 'Evidence reference returned by the backend.',
          };
        });
        return {
          id: item.id, title: item.name, detail: item.description, status: statuses[match.status],
          confidence: match.matching_confidence ?? match.confidence ?? null,
          extractionConfidence: match.extraction_confidence,
          explanation: plainLanguage(match.match_explanation), expectedAmount: item.amount ?? undefined,
          requiredEvidence: [item.required_document?.replace(/_/g, ' '), item.date_or_period, ...item.required_information.map((field) => plainLanguage(field).replace(/_/g, ' '))].filter(Boolean).join(' · '),
          missingInformation: match.exact_missing_information ? plainLanguage(match.exact_missing_information) : undefined,
          recommendedAction: plainLanguage(match.recommended_next_action),
          issues: match.unresolved_issues.map(plainLanguage), matchedEvidence: evidence, evidence: evidence[0],
        };
      });
      return {
        id, kind: kinds[record.journey_type], title: record.title, providerRequest: record.provider_request_text,
        requirements, timeline: [],
        nextAction: {
          title: plainLanguage(result.next_best_action.primary_action), reason: plainLanguage(result.next_best_action.reason),
          requirementId: result.next_best_action.target_requirement_id, secondary: result.next_best_action.secondary_actions.map(plainLanguage),
        },
        preflight: {
          readiness: result.readiness_status, summary: result.summary_explanation,
          completed: result.completed_requirements, total: result.total_requirements,
          missing: result.missing_requirements, partial: result.partial_requirements,
          invalid: result.invalid_requirements, review: result.needs_review_requirements,
          evidenceStatus: result.evidence_verification_status,
        },
      };
    } catch (error) {
      throw describeError(error);
    }
  }

  return {
    get,
    list: () => Promise.all(seededCases.map(get)),
    async upload(id: string, requirementId: string, file: File): Promise<Journey> {
      if (!/\.(pdf|png|jpg|jpeg|txt)$/i.test(file.name)) throw new Error('Choose a PDF, PNG, JPG, JPEG, or TXT file.');
      if (file.size > 15 * 1024 * 1024) throw new Error('Choose a file no larger than 15 MiB.');
      const form = new FormData();
      form.append('file', file);
      let result: UploadResult;
      try {
        result = (await client.post<UploadResult>(casePath(id) + '/documents', form)).data;
      } catch (error) {
        throw describeError(error);
      }
      if (!result.success) throw new Error(result.summary || 'The backend could not process this document.');
      try {
        const journey = await get(id);
        const target = journey.requirements.find((item) => item.id === requirementId);
        const detail = target && target.status !== 'completed'
          ? target.missingInformation || target.explanation
          : target?.explanation;
        return {
          ...journey,
          uploadSummary: result.uploaded_file + ' · ' + result.extracted_type.replace(/_/g, ' ')
            + (detail ? '. ' + detail : ''),
        };
      } catch {
        throw new Error('The backend accepted the file, but the updated results could not be loaded. Refresh the case before uploading again.');
      }
    },
  };
}
