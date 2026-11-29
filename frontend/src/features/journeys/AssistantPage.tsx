import { useState } from 'react';
import { accountApi, journeyApi, isJourneyDemo } from '../../services/api';
import { PageHeading, useResource, ErrorState } from './components';

export function AssistantPage() {
  const { data: cases, error, retry } = useResource('assistant', journeyApi.list);
  const [selected, setSelected] = useState('');
  const [message, setMessage] = useState('');
  const [answer, setAnswer] = useState<{ answer: string; mode: string }>();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  return <>
    <PageHeading eyebrow="Assistant" title="A little guidance for your next step"
      detail="Ask about your documents, an open requirement, or how to continue." />
    {error && <ErrorState error={error} retry={retry} />}
    <form className="fs-card fs-form" onSubmit={async e => {
      e.preventDefault(); setBusy(true); setFailure(''); setAnswer(undefined);
      try {
        if (isJourneyDemo) {
          const item = cases?.find(c => c.id === selected);
          setAnswer({ mode: 'Practice guidance', answer: item?.requirements.find(r => r.status !== 'completed')?.detail || 'Choose a case to see what you need to do next.' });
        } else setAnswer(await accountApi.ask(message, selected || undefined));
      } catch (e) { setFailure(e instanceof Error ? e.message : 'Please retry.'); }
      finally { setBusy(false); }
    }}>
      <label htmlFor="assistant-case">Which case would you like help with?</label>
      <select id="assistant-case" value={selected} onChange={e => setSelected(e.target.value)}>
        <option value="">General guidance</option>
        {cases?.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
      </select>
      <label htmlFor="question">Your question</label>
      <textarea id="question" required maxLength={4000} rows={4} value={message} onChange={e => setMessage(e.target.value)} placeholder="What should I upload next?" />
      <button className="fs-button" disabled={busy}>{busy ? 'Preparing your answer…' : 'Ask assistant'}</button>
      {failure && <p role="alert">{failure}</p>}
      {answer && <section aria-live="polite"><h2>{answer.mode}</h2><p style={{ whiteSpace: 'pre-wrap' }}>{answer.answer}</p></section>}
    </form>
  </>;
}
