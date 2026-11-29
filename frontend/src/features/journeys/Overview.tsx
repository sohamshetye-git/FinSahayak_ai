import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Activity, BadgeCheck, FileText, Layers3, Plus } from 'lucide-react';
import { isJourneyDemo, journeyApi } from '../../services/api';
import { ErrorState, JourneyIcon, PageHeading, Progress, Timeline, useResource } from './components';
import { journeyKinds } from './mockData';
import { nextRequirement, stages, summarize } from './model';
import type { JourneyKind } from './model';

const journeyTypes: JourneyKind[] = ['insurance', 'lending', 'payments'];

export function Overview() {
  const { data: journeys, error, retry } = useResource('overview', journeyApi.list);
  const active = journeys?.filter((journey) => !summarize(journey).ready) ?? [];
  const counts = journeys?.map(summarize) ?? [];
  const recent = journeys?.flatMap((journey) => journey.timeline.map((entry) => ({
    ...entry, detail: journey.title + ' · ' + entry.detail,
  }))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 4) ?? [];
  return <>
    <PageHeading eyebrow="Overview" title="Welcome to FinSahayak"
      detail="Track your financial journeys, see what’s verified, and know what to do next."
      action={<Link className="fs-button" to="/new-journey"><Plus size={19} aria-hidden="true" /> New journey</Link>} />
    {error && <ErrorState error={error} retry={retry} />}
    {!journeys && !error && <p role="status">Loading journeys…</p>}
    {journeys && <>
      <section className="fs-summary" aria-labelledby="summary-title">
        <div><p className="fs-eyebrow">Journey summary</p><h2 id="summary-title">Every requirement, accounted for.</h2>
          <p>See how your documents match each provider request and pick up where you left off.</p></div>
        <div className="fs-metrics">
          <div><Layers3 aria-hidden="true" /><strong>{active.length}</strong><span>Active journeys</span></div>
          <div><BadgeCheck aria-hidden="true" /><strong>{counts.reduce((sum, item) => sum + item.completed, 0)}</strong><span>Verified checks</span></div>
          <div><Activity aria-hidden="true" /><strong>{counts.reduce((sum, item) => sum + item.unresolved, 0)}</strong><span>Open checks</span></div>
        </div>
      </section>
      <div className="fs-section-title"><h2>Your cases</h2></div>
      <div className="fs-case-grid">
        {journeys.map((journey) => {
          const next = nextRequirement(journey);
          return <article className="fs-card fs-case" key={journey.id}>
            <div className="fs-case-label"><JourneyIcon kind={journey.kind} /><span>{journeyKinds[journey.kind].label}</span></div>
            <h3>{journey.title}</h3>
            <Progress journey={journey} />
            <div className="fs-case-next"><strong>{next ? 'Next action' : journey.submittedAt ? (isJourneyDemo ? 'Demo submitted' : 'Submitted') : summarize(journey).ready ? 'Ready to submit' : 'No requirements found'}</strong>
              {next && <p>{journey.nextAction?.title ?? next.detail}</p>}</div>
            <Link className="fs-button secondary" to={'/cases/' + journey.id} aria-label={'Open case: ' + journey.title}>Open case</Link>
          </article>;
        })}
      </div>
      {journeys.length === 0 && <p>No journeys yet. Start a journey to track a provider request.</p>}
      {recent.length > 0 && <section className="fs-card fs-recent"><h2>Recent activity</h2><Timeline events={recent} /></section>}
    </>}
  </>;
}

export function NewJourney() {
  const [params] = useSearchParams();
  const kind = journeyTypes.find((value) => value === params.get('type'));
  if (!isJourneyDemo) return <>
    <PageHeading eyebrow="New journey" title="Case creation unavailable"
      detail="The connected backend can analyze existing cases. It cannot create a case from your request yet." />
    <Link className="fs-button" to="/dashboard">View backend cases</Link>
  </>;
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
      <ol className="fs-steps">
        {stages.map((label, index) => <li key={label} aria-current={index === stage ? 'step' : undefined}>
          <span>{label}</span><strong>{index < stage ? 'Done' : index === stage ? 'In progress' : 'Queued'}</strong>
        </li>)}
      </ol>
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
    <PageHeading eyebrow="Evidence" title="Document workspace" detail="Open a case to view matched documents, review gaps, or attach new evidence." />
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
