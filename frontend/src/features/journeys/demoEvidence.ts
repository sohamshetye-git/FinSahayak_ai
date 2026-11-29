import type { Journey, Requirement } from './model';

export const demoEvidenceTypes = '.txt,.csv';

function matches(kind: Journey['kind'], item: Requirement, text: string) {
  if (kind === 'lending') {
    const month = item.id;
    const lastDay = month === 'april' || month === 'june' ? 30 : 31;
    const period = new RegExp('^statement period:\\s*0?1 ' + month + ' 2026 (?:to|[-–]) ' + lastDay + ' ' + month + ' 2026\\s*$', 'im');
    return /^.*\bbank statement\s*$/im.test(text) && period.test(text)
      && /^opening balance:\s*[\d,]+/im.test(text) && /^closing balance:\s*[\d,]+/im.test(text);
  }
  if (kind === 'insurance') {
    if (item.id === 'discharge') {
      return /^.*\bdischarge summary\s*$/im.test(text)
        && /^admission date:\s*\d/im.test(text) && /^discharge date:\s*\d/im.test(text);
    }
    if (item.id === 'bill') return /^.*\bfinal (?:hospital )?bill\s*$/im.test(text) && /^total(?: amount)?:\s*(?:INR|₹)?\s*\d/im.test(text);
    if (item.id === 'form') return /^.*\bclaim form\s*$/im.test(text) && /^signed by:\s*\S/im.test(text);
  }
  if (kind === 'payments' && item.expectedAmount !== undefined) {
    const amount = new RegExp('^refund amount:\\s*(?:INR|₹)?\\s*' + item.expectedAmount + '\\s*$', 'im');
    return /^.*\brefund settlement\s*$/im.test(text) && amount.test(text)
      && /^original payment reference:\s*DEMO-PAY-1800\s*$/im.test(text)
      && /^settlement status:\s*successful\s*$/im.test(text);
  }
  return false;
}

export async function validateDemoEvidence(kind: Journey['kind'], item: Requirement, file: File) {
  if (!/\.(txt|csv)$/i.test(file.name)) {
    throw new Error('Demo evidence checks require a TXT or CSV file. Use a sample from frontend/demo-documents.');
  }
  if (file.size > 1_000_000) throw new Error('Choose a demo evidence file under 1 MB.');
  const text = await file.text();
  if (!matches(kind, item, text)) {
    throw new Error('This document does not match “' + item.title + '”. Expected: ' + item.detail);
  }
}
