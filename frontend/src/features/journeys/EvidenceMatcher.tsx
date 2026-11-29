import { Link } from 'react-router-dom';
import { useResource, ErrorState, JourneyIcon, Progress } from './components';
import { journeyKinds } from './mockData';
import { mockJourneys } from './mockService';
import { nextRequirement } from './model';
import './journeys.css';

/** Evidence workflow inside the financial companion's existing sidebar. */
export function EvidenceMatcher() {
  const { data: journeys, error, retry } = useResource('matcher', mockJourneys.list);
  return <div className="fs-embedded">
    <header className="fs-heading"><div><p className="fs-eyebrow">Evidence matcher</p>
      <h1>Know exactly what is missing</h1>
      <p>Match each request to the documents you have. Keep verified progress and fix one precise gap at a time.</p></div></header>
    {error && <ErrorState error={error} retry={retry} />}
    {!journeys && !error && <p role="status">Loading evidence cases…</p>}
    <div className="fs-case-grid">
      {journeys?.map(journey => <article className="fs-card fs-case" key={journey.id}>
        <div className="fs-case-label"><JourneyIcon kind={journey.kind} /><span>{journeyKinds[journey.kind].label}</span></div>
        <h2>{journey.title}</h2><Progress journey={journey} />
        <div className="fs-case-next"><strong>What to do next</strong><p>{nextRequirement(journey)?.detail ?? 'All checks are complete.'}</p></div>
        <Link className="fs-button" to={'/cases/' + journey.id + '/evidence'}>Open evidence checks</Link>
      </article>)}
    </div>
  </div>;
}
