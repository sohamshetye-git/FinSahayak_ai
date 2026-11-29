import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FileCheck2, ScanSearch, Sparkles } from 'lucide-react';
import { intelligenceApi, isJourneyDemo } from '../../services/api';
import type { CaseIntelligence, Journey, ReviewCitation, ReviewLanguage } from './model';
import { summarize } from './model';

export function IntelligencePanel({ journey, onReviewed }: { journey: Journey; onReviewed: () => void }) {
  const [language, setLanguage] = useState<ReviewLanguage>('English');
  // Remount on language/evidence change, so an older request cannot replace a newer review.
  const version = JSON.stringify([journey.requirements, journey.providerRequest]);
  return <div className="fs-intelligence">
    <section className="fs-ai-intro">
      <div><p className="fs-eyebrow"><Sparkles size={18} aria-hidden="true" /> Your case, understood</p>
        <h2>Catch problems before you send</h2>
        <p>Review related documents together, understand possible follow-up questions, and prepare your next step.</p></div>
      <label>Review language<select value={language} onChange={e => setLanguage(e.target.value as ReviewLanguage)}>
        <option value="English">English</option><option value="Hindi">हिन्दी / Hindi</option>
      </select></label>
    </section>
    <ReviewPanel key={journey.id + language + version} journey={journey} language={language} onReviewed={onReviewed} />
    <ReadinessPreview key={version} journey={journey} />
  </div>;
}

function ReviewPanel({ journey, language, onReviewed }: { journey: Journey; language: ReviewLanguage; onReviewed: () => void }) {
  const [state, setState] = useState<CaseIntelligence>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (isJourneyDemo) return;
    let active = true;
    intelligenceApi.get(journey.id, language).then(result => { if (active) setState(result); })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : 'Unable to load AI review.'); });
    return () => { active = false; };
  }, [journey.id, language, attempt]);
  const report = state?.report;
  async function review() {
    setBusy(true); setError('');
    try { setState(await intelligenceApi.analyze(journey.id, language)); onReviewed(); }
    catch (e) { setError(e instanceof Error ? e.message : 'The review failed. Please retry.'); }
    finally { setBusy(false); }
  }
  return <>
    <section className="fs-card fs-ai-run" aria-busy={busy}>
      <div><h3><ScanSearch size={21} aria-hidden="true" /> Evidence-linked AI review</h3>
        <p>Checks names, dates, amounts and missing information across your case. Each finding includes the source it used.</p></div>
      {isJourneyDemo ? <p className="fs-note">AI review is available in your signed-in workspace. This is the practice workspace.</p>
        : !state && !error ? <p role="status">Checking AI availability…</p>
        : state && !state.enabled ? <p className="fs-note">AI is not connected yet. The app administrator needs to configure the server’s Gemini API key. You can still explore readiness below.</p>
        : <button className="fs-button" disabled={busy || !state || Boolean(report)} onClick={review}>
          <Sparkles size={18} aria-hidden="true" />{busy ? 'Reviewing your evidence…' : report ? 'Review is up to date' : 'Review my case with AI'}
        </button>}
      {state?.stale && !report && <p className="fs-note">Your documents have changed. Run a fresh review to use the latest evidence.</p>}
      {busy && <p role="status">Comparing your request and documents, checking source references, and preparing your action plan. This may take up to a minute.</p>}
      {error && <div role="alert"><p>{error}</p>{!state && <button className="fs-button secondary" onClick={() => { setError(''); setAttempt(a => a + 1); }}>Retry connection</button>}</div>}
    </section>
    {report && state && <div lang={language === 'Hindi' ? 'hi' : 'en'}>
      <section className="fs-card fs-ai-summary">
        <p className="fs-eyebrow">AI assessment · {new Date(report.generatedAt).toLocaleString()}</p>
        <h2>Your case at a glance</h2><p>{report.summary}</p>
        <p className="fs-muted">Based on your current request and extracted document information. Suggestions need your review; they do not change verification or predict provider approval.</p>
      </section>
      <div className="fs-ai-columns">
        <section className="fs-card"><h2>What may need a second look</h2>
          <p>Potential follow-ups to resolve before sending.</p>
          {report.findings.length === 0 && <p className="fs-note">The AI found no additional concerns in the available information. This does not establish document authenticity or guarantee acceptance.</p>}
          {report.findings.map((finding, index) => <article className="fs-ai-item" key={index}>
            <span className="fs-status review">{finding.severity === 'attention' ? 'Action suggested' : 'Check with your provider'}</span>
            <h3>{finding.title}</h3><p>{finding.explanation}</p>
            <Citations citations={finding.citations} state={state} />
          </article>)}
        </section>
        <section className="fs-card"><h2>Your action plan</h2><p>Suggested order, with the reason for each step.</p>
          {report.actions.length === 0 && <p>No additional action was suggested. Review the submission check before continuing.</p>}
          <ol className="fs-ai-plan">{report.actions.map((action, index) => <li key={action.requirementId}>
            <span className="fs-ai-number">{index + 1}</span><div><h3>{action.action}</h3><p>{action.reason}</p>
              <Citations citations={action.citations} state={state} />
              <Link className="fs-back" to={'/cases/' + journey.id + '/evidence#' + action.requirementId}>Review {journey.requirements.find(r => r.id === action.requirementId)?.title}<ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
          </li>)}</ol>
        </section>
      </div>
      <ProviderDraft key={report.generatedAt} draft={report.draft} state={state} />
    </div>}
  </>;
}

function Citations({ citations, state }: { citations: ReviewCitation[]; state: CaseIntelligence }) {
  return <details className="fs-ai-sources"><summary>Why this suggestion? View sources</summary>
    {citations.map((citation, i) => {
      const source = state.sources.find(s => s.id === citation.sourceId);
      return <div key={i}><strong>{source?.label ?? citation.sourceId}</strong><blockquote>{citation.quote}</blockquote>
        {source?.url && <a className="fs-back" href={source.url} download>Download source document</a>}
      </div>;
    })}
  </details>;
}

function ProviderDraft({ draft, state }: { draft: NonNullable<CaseIntelligence['report']>['draft']; state: CaseIntelligence }) {
  const [subject, setSubject] = useState(draft.subject);
  const [body, setBody] = useState(draft.body);
  const [notice, setNotice] = useState('');
  function download() {
    const url = URL.createObjectURL(new Blob([subject + '\n\n' + body], { type: 'text/plain;charset=utf-8' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'provider-message.txt'; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice('Draft downloaded. Review it before sending to your provider.');
  }
  return <section className="fs-card fs-form fs-ai-draft"><p className="fs-eyebrow"><FileCheck2 size={18} aria-hidden="true" /> Save time on the next message</p>
    <h2>A draft for your provider</h2><p>AI-written from this case. Edit the details before sharing. Downloading does not send it. Edits stay on this page until downloaded.</p>
    <label htmlFor="draft-subject">Subject</label><input id="draft-subject" value={subject} onChange={e => setSubject(e.target.value)} maxLength={400} />
    <label htmlFor="draft-body">Message</label><textarea id="draft-body" rows={9} value={body} onChange={e => setBody(e.target.value)} maxLength={10000} />
    <Citations citations={draft.citations} state={state} />
    <button className="fs-button" onClick={download} disabled={!subject.trim() || !body.trim()}>Download edited draft</button><p role="status">{notice}</p>
  </section>;
}

function ReadinessPreview({ journey }: { journey: Journey }) {
  const [selected, setSelected] = useState<string[]>([]);
  const counts = summarize(journey);
  const open = journey.requirements.filter(r => r.status !== 'completed');
  const projected = counts.completed + selected.length;
  const percent = counts.total ? Math.round(projected / counts.total * 100) : 0;
  return <section className="fs-card fs-whatif"><p className="fs-eyebrow">Plan your next move</p><h2>What changes if I fix this?</h2>
    <p>Select the requirements you plan to resolve. See the expected completeness if every selected requirement passes verification.</p>
    <div className="fs-forecast" aria-live="polite"><div><strong>{counts.percent}%</strong><span>Complete now</span></div><ArrowRight aria-hidden="true" />
      <div><strong>{percent}%</strong><span>After selected fixes</span></div><div><strong>{counts.total - projected}</strong><span>Requirements still open</span></div></div>
    <fieldset><legend>Requirements to resolve</legend>
      {open.map(item => <label className="fs-whatif-option" key={item.id}><input type="checkbox" checked={selected.includes(item.id)}
        onChange={e => setSelected(ids => e.target.checked ? [...ids, item.id] : ids.filter(id => id !== item.id))} />
        <span><strong>{item.title}</strong><span>{item.missingInformation || item.explanation}</span></span></label>)}
      {open.length === 0 && <p>Your current checklist is complete. Review any AI concerns and the submission check.</p>}
    </fieldset>
    <p className="fs-muted">Scenario calculation, not an AI approval prediction. Selecting a fix does not verify documents. Actual readiness is recalculated after upload and review.</p>
    <Link className="fs-button secondary" to={'/cases/' + journey.id + (open.length ? '/evidence' : '/preflight')}>{open.length ? 'Upload or replace documents' : 'Open submission check'}</Link>
  </section>;
}
