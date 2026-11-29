import type { JourneyKind, Journey, JourneyEvent, Requirement } from './model';

export const journeyKinds = {
  lending: {
    label: 'Lending', title: 'Personal loan verification',
    description: 'Check income and account records against a lender’s document request.',
    request: 'Please provide monthly bank statements for April, May, June, July and August 2026.',
  },
  insurance: {
    label: 'Insurance', title: 'Hospital reimbursement claim',
    description: 'Match hospital paperwork to an insurer’s claim checklist.',
    request: 'Please submit the final hospital bill, discharge summary and signed claim form.',
  },
  payments: {
    label: 'Payments / Fintech', title: 'Refund reconciliation',
    description: 'Reconcile expected refunds with recorded payments and exceptions.',
    request: 'Reconcile a ₹1,800 refund. ₹900 is successful, ₹600 is pending, and the ₹300 record references another transaction.',
  },
};

const months = ['April', 'May', 'June', 'July', 'August'];

function documentRequirement(id: string, title: string, detail: string, file?: string): Requirement {
  return {
    id, title, detail, status: file ? 'completed' : 'missing',
    explanation: file ? 'The sample document matches this requirement.' : 'No matching document is available.',
    confidence: file ? 0.98 : null,
    evidence: file ? { name: file, summary: detail } : undefined,
  };
}

export function sampleRequirements(kind: JourneyKind): Requirement[] {
  if (kind === 'lending') {
    return months.map((month) => documentRequirement(
      month.toLowerCase(), month + ' bank statement', 'Full calendar-month coverage for ' + month + ' 2026.',
      month === 'July' ? undefined : month.toLowerCase() + '-2026-statement.pdf',
    ));
  }
  if (kind === 'insurance') {
    return [
      documentRequirement('bill', 'Final hospital bill', 'Itemised final bill from the treating hospital.', 'final-hospital-bill.pdf'),
      documentRequirement('discharge', 'Discharge summary', 'Hospital-issued summary with admission and discharge dates.'),
      documentRequirement('form', 'Signed claim form', 'Completed reimbursement claim form signed by the policyholder.', 'signed-claim-form.pdf'),
    ];
  }
  return [
    { id: 'settled', title: 'Successful refund', detail: 'Confirm the settled refund against the original payment.',
      expectedAmount: 900, recordedAmount: 900, status: 'completed', confidence: 0.99,
      explanation: 'The sample settlement references the original payment.',
      evidence: { name: 'refund-ledger.csv', summary: 'A ₹900 credit is marked successful.' } },
    { id: 'pending', title: 'Pending refund', detail: 'Obtain settlement confirmation for the ₹600 pending refund.',
      expectedAmount: 600, recordedAmount: 600, status: 'partial', confidence: 0.94,
      explanation: 'The refund was initiated. Settlement is still pending.',
      evidence: { name: 'refund-ledger.csv', summary: 'A ₹600 refund is marked pending.' } },
    { id: 'mismatch', title: 'Incorrect refund record', detail: 'Get a corrected ₹300 refund record referencing the original payment.',
      expectedAmount: 300, recordedAmount: 300, status: 'review', confidence: 0.96,
      explanation: 'The ₹300 record references a different payment and cannot be counted as settled here.',
      evidence: { name: 'refund-ledger.csv', summary: 'The ₹300 record has a mismatched transaction reference.' } },
  ];
}

export function event(title: string, detail: string, at = new Date().toISOString()): JourneyEvent {
  return { id: crypto.randomUUID(), title, detail, at };
}

export function analysisEvents(requirements: Requirement[], at?: string) {
  const matched = requirements.filter((item) => item.evidence).length;
  const unresolved = requirements.length - requirements.filter((item) => item.status === 'completed').length;
  return [
    event('Analysis completed', requirements.length + ' checks evaluated.', at),
    event('Evidence mapped', matched + ' evidence matches found.', at),
    event(unresolved ? 'Gap identified' : 'All checks verified',
      unresolved ? unresolved + ' checks still need attention.' : 'The journey is ready for preflight.', at),
  ];
}

export function seedJourneys(): Journey[] {
  return (Object.keys(journeyKinds) as JourneyKind[]).map((kind, index) => {
    const sample = journeyKinds[kind];
    const requirements = sampleRequirements(kind);
    const at = new Date(Date.now() - (index + 1) * 3600000).toISOString();
    return {
      id: 'sample-' + kind, kind, title: sample.title, providerRequest: sample.request, requirements,
      expectedTotal: kind === 'payments' ? 1800 : undefined,
      timeline: [event('Request uploaded', 'Sample provider request added.', at), ...analysisEvents(requirements, at)],
    };
  });
}
