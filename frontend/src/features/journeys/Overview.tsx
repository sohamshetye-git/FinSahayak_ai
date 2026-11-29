import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BadgeCheck, CircleAlert, FileText, Plus } from 'lucide-react';
import { isJourneyDemo, journeyApi } from '../../services/api';
import { ErrorState, JourneyIcon, PageHeading, Progress, Timeline, useResource } from './components';
import { journeyKinds } from './mockData';
import { nextRequirement, stages, summarize } from './model';
import type { JourneyKind } from './model';

const journeyTypes: JourneyKind[] = ['insurance', 'lending', 'payments'];

export function Overview() {
  const { data: journeys, error, retry } = useResource('overview', journeyApi.list);
  const cards = (journeys ?? []).map((journey) => ({ journey, progress: summarize(journey) }));
  const needsAttention = cards.filter(({ journey, progress }) => !journey.submittedAt && !progress.ready).length;
  const finished = cards.filter(({ journey, progress }) => Boolean(journey.submittedAt) || progress.ready).length;
  const recent = journeys?.flatMap((journey) => journey.timeline.map((entry) => ({
    ...entry, detail: journey.title + ' · ' + entry.detail,
  }))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 4) ?? [];

  return <>
    <PageHeading eyebrow="Dashboard" title="Your financial cases"
      detail="See what’s ready, what’s missing, and what to do next."
      action={<Link className="fs-button" to="/new-journey"><Plus size={19} aria-hidden="true" /> Start a new case</Link>} />
    {error && error !== 'Not Found' && <ErrorState error={error} retry={retry} />}
    {!journeys && !error && <p role="status">Loading your cases…</p>}
    {(journeys || error === 'Not Found') && <>
      {cards.length > 0 && <section className="fs-dashboard-summary" aria-label="Case status summary">
        <span><CircleAlert aria-hidden="true" /> <strong>{needsAttention}</strong> need attention</span>
        <span><BadgeCheck aria-hidden="true" /> <strong>{finished}</strong> ready or submitted</span>
      </section>}
      <div className="fs-section-title"><h2>Your cases</h2>{!isJourneyDemo && <a className="fs-back" href="/api/workspace/export">Export case summary</a>}</div>
      <div className="fs-case-grid">
        {cards.length === 0 && (
          <div className="fs-card" style={{ gridColumn: '1 / -1', padding: '2.5rem', textAlign: 'center' }}>
            <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
              No active cases found in your workspace yet. Start your first journey to track requirements and recover finances.
            </p>
            <Link className="fs-button" to="/new-journey" style={{ display: 'inline-flex' }}>
              <Plus size={18} aria-hidden="true" /> Start your first case
            </Link>
          </div>
        )}
        {cards.map(({ journey, progress }) => {
          const next = nextRequirement(journey);
          const label = journey.submittedAt ? (isJourneyDemo ? 'Demo submitted' : 'Submitted')
            : progress.ready ? 'Ready to submit'
            : journey.preflight?.readiness === 'NEEDS_HUMAN_REVIEW' ? 'Needs review' : 'Needs attention';
          const demoAction = next?.status === 'missing' ? 'Upload ' + next.title + '.' : next?.detail;
          const action = !progress.ready && !journey.submittedAt ? journey.nextAction?.title ?? demoAction : undefined;
          const path = '/cases/' + encodeURIComponent(journey.id);
          return <article className="fs-card fs-case" key={journey.id}>
            <div className="fs-case-label"><JourneyIcon kind={journey.kind} /><span>{journeyKinds[journey.kind].label}</span></div>
            <h3>{journey.title}</h3>
            <span className={'fs-status fs-case-status ' + (progress.ready || journey.submittedAt ? 'completed' : 'partial')}>{label}</span>
            <Progress journey={journey} />
            {action && <div className="fs-case-next"><strong>What to do next</strong><p>{action}</p></div>}
            <Link className="fs-button secondary" to={path + (progress.ready || journey.submittedAt ? '/preflight' : '')}
              aria-label={(progress.ready || journey.submittedAt ? 'Check submission: ' : 'Continue: ') + journey.title}>
              {progress.ready || journey.submittedAt ? 'Check submission' : 'Continue'}
            </Link>
            <Link className="fs-back" to={path + '/intelligence'}>AI review & action plan</Link>
          </article>;
        })}
      </div>
      {cards.length === 0 && <p>'No cases yet. Start a new case to track your documents.'</p>}
      {recent.length > 0 && <details className="fs-card fs-recent fs-request">
        <summary>Recent activity</summary><Timeline events={recent} />
      </details>}
    </>}
  </>;
}
export function NewJourney() {
  const [params] = useSearchParams();
  const kind = journeyTypes.find((value) => value === params.get('type'));
  if (kind) return <JourneyForm key={kind} kind={kind} />;
  return <>
    <PageHeading eyebrow="New journey" title="What are you working on?"
      detail="Choose a journey to start checking a provider request against your evidence." />
    <div className="fs-case-grid">
      {journeyTypes.map((type) => {
        const info = journeyKinds[type];
        return <article className="fs-card fs-case" key={type}>
          <JourneyIcon kind={type} /><h2>{info.label}</h2><p>{info.description}</p>
          <div className="fs-case-next"><strong>Example journey</strong><p>{info.title}</p></div>
          <Link className="fs-button" to={'?type=' + type}>Start {info.label}</Link>
        </article>;
      })}
    </div>
  </>;
}

function JourneyForm({ kind }: { kind: JourneyKind }) {
  const navigate = useNavigate();
  const [request, setRequest] = useState('');
  const [file, setFile] = useState<File>();
  const [stage, setStage] = useState<number>();
  const [error, setError] = useState('');
  const info = journeyKinds[kind];

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (stage !== undefined) return;
    if (!request.trim() && !file) {
      setError('Enter the provider request or attach a request document.');
      return;
    }
    setError('');
    try {
      const journey = await journeyApi.create({ kind, providerRequest: request, document: file }, setStage);
      navigate('/cases/' + journey.id, { replace: true });
    } catch (failure) {
      setStage(undefined);
      setError(failure instanceof Error ? failure.message : 'Analysis failed. Try again.');
    }
  }

  return <>
    <PageHeading eyebrow={info.label} title={stage === undefined ? 'Add the provider request' : 'Request analysis'}
      detail={stage === undefined ? 'Paste the request, attach a document, or do both.' : isJourneyDemo
        ? 'Running the selected sample checklist.' : 'Waiting for the provider request analysis.'} />
    {error && <ErrorState error={error} />}
    {stage !== undefined && <section className="fs-card fs-form">
      <h2>Analysis in progress</h2>
      <p role="status">{stages[stage]}…</p>
      {isJourneyDemo && <ol className="fs-steps">
        {stages.map((label, index) => <li key={label} aria-current={index === stage ? 'step' : undefined}>
          <span>{label}</span><strong>{index < stage ? 'Done' : index === stage ? 'In progress' : 'Queued'}</strong>
        </li>)}
      </ol>}
    </section>}
    <form className="fs-card fs-form" onSubmit={start} hidden={stage !== undefined}>
      {isJourneyDemo && <p className="fs-note">Demo analysis uses a sample checklist for this journey type. Your request and attachment are saved alongside the case.</p>}
      <label htmlFor="provider-request">Provider request</label>
      <textarea id="provider-request" rows={5} value={request} onChange={(e) => setRequest(e.target.value)}
        placeholder="Paste the message from your provider" />
      {isJourneyDemo && <button type="button" className="fs-button secondary" onClick={() => setRequest(info.request)}>Use sample request</button>}
      <label htmlFor="request-file">Request document</label>
      <input id="request-file" type="file" accept=".pdf,.jpg,.jpeg,.png,.txt,.csv,.docx"
        onChange={(e) => setFile(e.target.files?.[0])} />
      <div className="fs-actions">
        <Link className="fs-button secondary" to="/new-journey">Change journey type</Link>
        <button className="fs-button" type="submit"><FileText size={18} aria-hidden="true" /> Start analysis</button>
      </div>
    </form>
  </>;
}

export function EvidenceIndex() {
  const { data, error, retry } = useResource('evidence', journeyApi.list);
  return <>
    <PageHeading eyebrow="Evidence" title="Your documents" detail="Choose a case to see the documents already checked and what you still need to add." />
    {error && <ErrorState error={error} retry={retry} />}
    {!data && !error && <p role="status">Loading evidence…</p>}
    {data?.length === 0 && <p>No case evidence yet.</p>}
    <div className="fs-case-grid">
      {data?.map((journey) => <article className="fs-card fs-case" key={journey.id}>
        <JourneyIcon kind={journey.kind} /><h2>{journey.title}</h2>
        <p>{journey.requirements.filter((item) => item.evidence).length} requirements have evidence attached.</p>
        <Link className="fs-button secondary" to={'/cases/' + journey.id + '/evidence'}>Open evidence</Link>
      </article>)}
    </div>
  </>;
}
