import { liveEvidenceTypes } from '../../services/requirementEngine';
import { demoEvidenceTypes } from './demoEvidence';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, useParams } from 'react-router-dom';
import { BadgeCheck, CircleAlert, FileText, Upload } from 'lucide-react';
import { journeyApi, isJourneyDemo, documentApi } from '../../services/api';
import { ErrorState, JourneyIcon, PageHeading, Progress, Status, Timeline, useResource } from './components';
import { journeyKinds } from './mockData';
import { nextRequirement, summarize } from './model';
import type { Evidence, Journey, Requirement } from './model';
import { IntelligencePanel } from './IntelligencePanel';

const tabs = [
  { path: '', label: 'Checklist' }, { path: 'evidence', label: 'Documents' },
  { path: 'intelligence', label: 'AI review' },
  { path: 'preflight', label: 'Submission check' }, { path: 'timeline', label: 'Activity' },
];

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

function actionTitle(item: Requirement) {
  if (item.status === 'missing') {
    const name = item.title === 'Discharge summary' ? 'discharge summary' : item.title;
    return 'Upload your ' + name + '.';
  }
  if (item.id === 'pending' && item.status === 'partial') return 'Request confirmation for the ₹600 pending refund.';
  if (item.id === 'mismatch' && item.confidence !== null) return 'Get the corrected ₹300 refund record.';
  return item.status === 'partial' ? 'Complete the evidence for ' + item.title.toLowerCase() + '.'
    : 'Review ' + item.title.toLowerCase() + '.';
}

export function CaseRoute() {
  const { caseId, view = '' } = useParams();
  if (!caseId || !tabs.some((tab) => tab.path === view)) return <Navigate to="/dashboard" replace />;
  return <CaseWorkspace key={caseId} caseId={caseId} view={view} />;
}

function CaseWorkspace({ caseId, view }: { caseId: string; view: string }) {
  const { data: journey, error, retry, replace } = useResource(caseId, journeyApi.get);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [preview, setPreview] = useState<Evidence>();
  const errorRegion = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (actionError) errorRegion.current?.focus();
  }, [actionError]);
  const base = '/cases/' + encodeURIComponent(caseId);

  async function runAction(work: () => Promise<Journey>, message: string) {
    setBusy(true);
    setActionError('');
    setNotice('');
    try {
      replace(await work());
      setNotice(message);
    } catch (failure) {
      setActionError(failure instanceof Error ? failure.message : 'Unable to update evidence.');
    } finally {
      setBusy(false);
    }
  }

  function upload(item: Requirement) {
    return (file: File) => runAction(() => journeyApi.upload(caseId, item.id, file), 'Evidence attached. Check the updated requirement status.');
  }

  if (error) return <ErrorState error={error} retry={retry} />;
  if (!journey) return <p role="status">Loading case…</p>;
  const counts = summarize(journey);
  const submitted = Boolean(journey.submittedAt);
  const submittedLabel = isJourneyDemo ? 'Demo submitted' : 'Submitted';
  const next = journey.nextAction ? journey.requirements.find((item) => item.id === journey.nextAction.requirementId) : nextRequirement(journey);
  const readinessTitle = journey.preflight?.readiness === 'NEEDS_HUMAN_REVIEW' ? 'Human review needed' : 'Action needed before submitting';
  const completed = journey.requirements.filter((item) => item.status === 'completed');
  const unresolved = journey.requirements.filter((item) => item.status !== 'completed');
  const missing = unresolved.filter((item) => item.status === 'missing');
  const verifiedEvidence = completed.filter((item) => item.evidence).length;
  const coveredMonths = completed.map((item) => item.title.split(' ')[0]);
  const coverage = coveredMonths.length > 1
    ? coveredMonths.slice(0, -1).join(', ') + ' and ' + coveredMonths[coveredMonths.length - 1]
    : coveredMonths[0];
  const verifiedTotal = completed.reduce((sum, item) => sum + (item.recordedAmount ?? 0), 0);
  return <>
    <Link className="fs-back" to="/evidence-matcher">All evidence cases</Link>
    <PageHeading eyebrow={journeyKinds[journey.kind].label} title={journey.title}
      detail={submitted ? submittedLabel + '.' : counts.ready ? 'All requirements are verified.' : counts.unresolved + ' of ' + counts.total + ' requirements need attention.'}
      action={<JourneyIcon kind={journey.kind} />} />
    <nav className="fs-tabs" aria-label="Case views">
      {tabs.map((tab) => <NavLink end key={tab.path} to={tab.path ? base + '/' + tab.path : base}>{tab.label}</NavLink>)}
    </nav>
    {actionError && <div tabIndex={-1} ref={errorRegion}><ErrorState error={actionError} retry={isJourneyDemo ? undefined : retry} /></div>}
    <p className="fs-announcement" aria-live="polite">{notice}</p>
    {busy && <p role="status">Processing…</p>}
    {journey.uploadSummary && <p className="fs-note">{journey.uploadSummary}</p>}
    {view === 'intelligence' && <IntelligencePanel journey={journey} onReviewed={() => runAction(() => journeyApi.get(caseId), 'AI review saved to activity.')} />}

    {view === '' && <>
      <section className="fs-card fs-ai-teaser"><div><p className="fs-eyebrow">Go beyond the checklist</p><h2>Could anything cause a follow-up?</h2>
        <p>Ask AI to compare your evidence, explain possible issues, and draft your next message.</p></div>
        <Link className="fs-button secondary" to={base + '/intelligence'}>Explore AI review</Link></section>
      <section className="fs-next">
        {next ? <>
          <CircleAlert aria-hidden="true" />
          <div><p className="fs-eyebrow">What to do next</p><h2>{journey.nextAction?.title ?? actionTitle(next)}</h2>
            <p>{journey.nextAction?.reason ?? next.explanation}</p>
            {next.missingInformation && <p>{next.missingInformation}</p>}
            {isJourneyDemo && journey.kind === 'lending' && completed.length > 0 && counts.missing === 1 && counts.unresolved === 1 &&
              <p>{coverage} {coveredMonths.length === 1 ? 'is' : 'are'} already verified. Only {next.title.split(' ')[0]} is missing.</p>}
          </div>
          {(next.status === 'missing' || (!isJourneyDemo && next.status !== 'review')) ? <UploadButton item={next} busy={busy} onFile={upload(next)} />
            : <Link className="fs-button" to={base + '/evidence'}>View documents</Link>}
        </> : <>
          <BadgeCheck aria-hidden="true" />
          <div><h2>{journey.nextAction?.title ?? (submitted ? submittedLabel : counts.ready ? 'Ready to submit' : 'No requirements found')}</h2>
            <p>{journey.nextAction?.reason ?? (submitted ? 'View the submission record.' : counts.ready ? 'All requirements are verified. Open the submission check to finish.' : 'Review the provider request for required information.')}</p></div>
          <Link className="fs-button" to={base + '/preflight'}>{submitted ? 'View submission' : counts.ready ? 'Ready to submit' : 'Check submission readiness'}</Link>
        </>}
      </section>
      <section className="fs-card fs-checklist">
        <div className="fs-section-title"><h2>{!isJourneyDemo ? 'What your provider needs' : journey.kind === 'lending' ? 'Bank statement coverage' : journey.kind === 'payments' ? 'Refund reconciliation' : 'Claim checklist'}</h2>
          <Link className="fs-back" to={base + '/evidence'}>View documents</Link></div>
        {journey.expectedTotal !== undefined && <p>Expected entitlement <strong>{rupees.format(journey.expectedTotal)}</strong> · Verified <strong>{rupees.format(verifiedTotal)}</strong></p>}
        <Progress journey={journey} />
        {counts.unresolved > 0 && <p>{counts.unresolved} {counts.unresolved === 1 ? 'item still needs' : 'items still need'} attention.</p>}
        <ul className="fs-checks">{journey.requirements.map((item) => <li key={item.id}>
          <div><strong>{item.title}</strong><p>{item.explanation}</p></div>
          {item.recordedAmount !== undefined && <strong>{rupees.format(item.recordedAmount)}</strong>}
          <Status item={item} />
        </li>)}</ul>
      </section>
      <details className="fs-card fs-request">
        <summary>Provider request</summary>
        {journey.providerRequest && <p>{journey.providerRequest}</p>}
        {journey.requestDocument && <button className="fs-button secondary" onClick={() => setPreview(journey.requestDocument)}>
          View {journey.requestDocument.name}
        </button>}
      </details>
    </>}

    {view === 'evidence' && <section aria-labelledby="evidence-title">
      {!isJourneyDemo && <SmartUpload busy={busy} onFile={file => runAction(() => documentApi.match(caseId, file), 'Document matched to your checklist.')} />}
      <div className="fs-section-title"><h2 id="evidence-title">Documents and checks</h2></div>
      {isJourneyDemo && <p>Use a matching TXT or CSV document. Replacing verified evidence sends that requirement back for review.</p>}
      <div className="fs-evidence-grid">
        {journey.requirements.map((item) => <article className="fs-card fs-evidence-card" id={item.id} key={item.id}>
          <div className="fs-section-title"><h3>{item.title}</h3><Status item={item} /></div>
          <dl>
            <dt>Required information</dt><dd>{item.detail}</dd>
            <dt>Matched evidence</dt><dd>{item.matchedEvidence ? item.matchedEvidence.length > 0
              ? <ul>{item.matchedEvidence.map((evidence, index) => <li key={index}>
                  <button className="fs-back" onClick={() => setPreview(evidence)}>{evidence.name}</button>
                  <p>{evidence.summary}</p>
                </li>)}</ul> : 'No match' : item.evidence?.summary ?? 'No match'}</dd>
            {!item.matchedEvidence && <><dt>Document</dt><dd>{item.evidence?.name ?? 'No document'}</dd></>}
            {item.requiredEvidence && <><dt>Evidence required</dt><dd>{item.requiredEvidence}</dd></>}
            {item.missingInformation && <><dt>Exact gap</dt><dd>{item.missingInformation}</dd></>}
            {item.recommendedAction && item.status !== 'completed' && <><dt>Next action</dt><dd>{item.recommendedAction}</dd></>}
            {Boolean(item.issues?.length) && <><dt>Warnings</dt><dd>{item.issues.join(' · ')}</dd></>}
            <dt>Explanation</dt><dd>{item.explanation}</dd>
          </dl>
          <details className="fs-document-details">
            <summary>How this was checked</summary><dl>
            {item.extractionConfidence !== undefined && <><dt>Extraction confidence</dt><dd>{Math.round(item.extractionConfidence * 100)}%</dd></>}
            <dt>{isJourneyDemo ? 'Confidence' : 'Match confidence'}</dt><dd>{item.confidence === null ? 'Unavailable' : Math.round(item.confidence * 100) + '%'}</dd>
            </dl>
          </details>
          <div className="fs-actions">
            {isJourneyDemo && item.evidence && <button className="fs-button secondary" onClick={() => setPreview(item.evidence)}>
              <FileText size={18} aria-hidden="true" /> View evidence
            </button>}
            {<UploadButton item={item} busy={busy} onFile={upload(item)} />}
            {isJourneyDemo && item.status === 'review' && item.evidence && item.canVerify && <button className="fs-button secondary"
              disabled={busy} onClick={() => runAction(() => journeyApi.verify(caseId, item.id), 'Verification recorded.')}>
              Confirm demo review
            </button>}
          </div>
        </article>)}
      </div>
    </section>}

    {view === 'preflight' && <section className="fs-card fs-preflight">
      <p className="fs-eyebrow">Submission check</p>
      <h2>{submitted ? submittedLabel : counts.ready ? 'Ready to submit' : readinessTitle}</h2>
      <div className="fs-stat-grid">
        <Stat label="Requirements completed" value={counts.completed} tone="completed" />
        <Stat label="Requirements unresolved" value={counts.unresolved} />
        {isJourneyDemo && <Stat label="Evidence verified" value={verifiedEvidence} tone="completed" />}
        <Stat label="Missing requirements" value={journey.preflight?.missing ?? missing.length} tone="missing" />
        {journey.preflight && <>
          <Stat label="Invalid evidence" value={journey.preflight.invalid} tone="missing" />
          <Stat label="Needs review" value={journey.preflight.review} />
          <Stat label="Partial" value={journey.preflight.partial} />
        </>}
      </div>
      {journey.preflight && <>
        <p>{journey.preflight.summary}</p>
        <p>Evidence status {journey.preflight.evidenceStatus.toLowerCase().replace(/_/g, " ")}.</p>
        {journey.nextAction?.secondary.map((action) => <p key={action}>{action}</p>)}
      </>}
      {unresolved.length > 0 ? <>
        <h3>Open requirements</h3>
        <ul className="fs-checks">{unresolved.map((item) => <li key={item.id}><div><strong>{item.title}</strong>
          <p>{item.missingInformation || item.detail}</p>{item.recommendedAction && <p>{item.recommendedAction}</p>}{Boolean(item.issues?.length) && <p>{item.issues.join(" · ")}</p>}</div><Status item={item} /></li>)}</ul>
      </> : <p>{submitted
        ? 'Your submission is recorded in the timeline.'
        : counts.ready
          ? isJourneyDemo ? 'All checks are complete. Submit demo records the result in this workspace.' : 'Your documents are ready. Save a submission record here, then send your documents to your provider.'
          : 'Add a provider request with requirements to complete the submission check.'}</p>}
      <div className="fs-actions">
        {counts.ready && !submitted && <button className="fs-button" disabled={busy}
          onClick={() => runAction(() => journeyApi.submit(caseId), 'Submission recorded.')}>
          {busy ? 'Saving…' : isJourneyDemo ? 'Submit demo' : 'Save submission'}
        </button>}
        <Link className={counts.ready ? 'fs-button secondary' : 'fs-button'} to={base + '/evidence'}>
          {counts.ready ? 'Review verified evidence' : 'Resolve open checks'}
        </Link>
        <Link className="fs-button secondary" to={base + '/timeline'}>View timeline</Link>
        {!isJourneyDemo && <button className="fs-button secondary" disabled={busy} onClick={() =>
          runAction(() => journeyApi.get(caseId), 'Submission check refreshed.')}>Refresh submission check</button>}
      </div>
    </section>}

    {view === 'timeline' && <section className="fs-card">
      <h2>Case activity</h2><Timeline events={journey.timeline} />
    </section>}
    {preview && <EvidenceDialog evidence={preview} close={() => setPreview(undefined)} />}
  </>;
}

function Stat({ label, value, tone = '' }: { label: string; value: number; tone?: string }) {
  return <div className={'fs-stat ' + tone}><strong>{value}</strong><span>{label}</span></div>;
}

function SmartUpload({ busy, onFile }: { busy: boolean; onFile: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return <section className="fs-next"><div><p className="fs-eyebrow">Automatic document matching</p>
    <h2>Not sure where your document belongs?</h2><p>Upload it once. We read its contents and find the matching requirement. If the match is unclear, we’ll ask you to choose.</p>
    <p>AI interpretation is used when connected; otherwise the local content checker handles supported document types. A matching document for the same period replaces the active version.</p></div>
    <input ref={input} type="file" hidden accept={liveEvidenceTypes} onChange={e => {
      const file = e.target.files?.[0]; if (file) onFile(file); e.target.value = '';
    }} />
    <button className="fs-button" disabled={busy} onClick={() => input.current?.click()}><Upload size={18} aria-hidden="true" />{busy ? 'Reading document…' : 'Upload & find a match'}</button>
  </section>;
}

function UploadButton({ item, busy, onFile }: { item: Requirement; busy: boolean; onFile: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const label = item.evidence ? 'Add or replace document' : 'Upload document';
  return <div>
    <input ref={input} type="file" hidden accept={isJourneyDemo ? demoEvidenceTypes : liveEvidenceTypes} onChange={(event) => {
      const file = event.target.files?.[0];
      if (file) onFile(file);
      event.target.value = '';
    }} />
    <button className="fs-button" disabled={busy} aria-label={label + ' for ' + item.title} onClick={() => input.current?.click()}>
      <Upload size={18} aria-hidden="true" /> {busy ? 'Updating…' : label}
    </button>
  </div>;
}

function EvidenceDialog({ evidence, close }: { evidence: Evidence; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return <dialog ref={dialog} className="fs-dialog" onClose={close} aria-labelledby="document-title">
    <p className="fs-eyebrow">Evidence details</p>
    <h2 id="document-title">{evidence.name}</h2><p>{evidence.summary}</p>
    <div className="fs-actions">
      {evidence.url && <a className="fs-button" href={evidence.url} download={evidence.name}>Download original</a>}
      <form method="dialog"><button className="fs-button secondary">Close</button></form>
    </div>
  </dialog>;
}
