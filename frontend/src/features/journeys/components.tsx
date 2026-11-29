import { AccountMenu } from './Account';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Activity, BadgeCheck, Banknote, Calculator, CreditCard, FolderOpen, LayoutDashboard, Plus, ShieldCheck } from 'lucide-react';
import type { Journey, JourneyEvent, JourneyKind, Requirement } from './model';
import { statusLabels, summarize } from './model';
import { isJourneyDemo } from '../../services/api';
import './journeys.css';

export const kindIcons = { lending: Banknote, insurance: ShieldCheck, payments: CreditCard };

export function JourneyLayout() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.getElementById('journey-main')?.focus();
  }, [pathname]);
  return (
    <div className="fs-app">
      <a className="fs-skip" href="#journey-main">Skip to content</a>
      <aside className="fs-sidebar">
        <Link className="fs-brand" to="/dashboard"><ShieldCheck aria-hidden="true" /> FinSahayak</Link>
        <nav aria-label="Primary navigation">
          <NavLink to="/dashboard"><LayoutDashboard aria-hidden="true" /> Dashboard</NavLink>
          <NavLink to="/new-journey"><Plus aria-hidden="true" /> New case</NavLink>
          <NavLink to="/assistant"><BadgeCheck aria-hidden="true" /> Assistant</NavLink>
          <NavLink to="/evidence"><FolderOpen aria-hidden="true" /> Documents</NavLink>
          <NavLink to="/calculator"><Calculator aria-hidden="true" /> Loan calculator</NavLink>
        </nav>
        <div className="fs-sidebar-footer"><BadgeCheck aria-hidden="true" /> {isJourneyDemo ? 'Demo workspace' : 'Financial workspace'}</div>
      </aside>
      <main id="journey-main" tabIndex={-1}>
        <div className="fs-topbar"><span>Financial workspace</span><span className="fs-mode">{isJourneyDemo ? "Practice mode" : "Personal workspace"}</span><AccountMenu /></div>
        <div className="fs-content"><Outlet /></div>
      </main>
    </div>
  );
}

export function PageHeading({ eyebrow, title, detail, action }: {
  eyebrow: string; title: string; detail: string; action?: ReactNode;
}) {
  return <header className="fs-heading">
    <div><p className="fs-eyebrow">{eyebrow}</p><h1>{title}</h1><p>{detail}</p></div>
    {action}
  </header>;
}

export function JourneyIcon({ kind }: { kind: JourneyKind }) {
  const Icon = kindIcons[kind];
  return <span className={'fs-icon ' + kind}><Icon aria-hidden="true" /></span>;
}

export function Progress({ journey }: { journey: Journey }) {
  const { percent, completed, total } = summarize(journey);
  return <div className="fs-progress">
    <div><span>{completed} of {total} verified</span><strong>{percent}%</strong></div>
    <progress max={100} value={percent} aria-label="Requirements verified" />
  </div>;
}

const dateTime = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
export function Timeline({ events }: { events: JourneyEvent[] }) {
  return <ol className="fs-events">
    {events.map((entry) => <li key={entry.id}>
      <span className="fs-event-icon"><Activity size={16} aria-hidden="true" /></span>
      <div><strong>{entry.title}</strong><p>{entry.detail}</p>
        <time dateTime={entry.at}>{dateTime.format(new Date(entry.at))}</time></div>
    </li>)}
  </ol>;
}

export function Status({ item }: { item: Requirement }) {
  return <span className={'fs-status ' + item.status}>{statusLabels[item.status]}</span>;
}

export function ErrorState({ error, retry }: { error: string; retry?: () => void }) {
  return <div className="fs-card fs-error" role="alert">
    <p>{error}</p>{retry && <button className="fs-button secondary" onClick={retry}>Try again</button>}
  </div>;
}

export function useResource<T>(key: string, load: (key: string) => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>();
  useEffect(() => {
    let active = true;
    load(key).then(
      (data) => { if (active) setResult({ key, data }); },
      (error: unknown) => {
        if (active) setResult({ key, error: error instanceof Error ? error.message : 'Unable to load data.' });
      },
    );
    return () => { active = false; };
  }, [key, load, attempt]);
  return {
    data: result?.key === key ? result.data : undefined,
    error: result?.key === key ? result.error : undefined,
    retry: () => { setResult(undefined); setAttempt((value) => value + 1); },
    replace: (data: T) => setResult({ key, data }),
  };
}
