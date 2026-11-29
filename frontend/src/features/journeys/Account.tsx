import { createContext, useContext, useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, Navigate, Outlet } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { accountApi, isJourneyDemo } from '../../services/api';
import type { User } from '../../services/api';

const Session = createContext<{ user?: User; refresh: () => Promise<void> }>({ refresh: async () => {} });

export function AccountGate() {
  const [user, setUser] = useState<User>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  async function refresh() {
    setError('');
    setLoading(true);
    try { setUser(await accountApi.me()); }
    catch (failure: any) {
      setUser(undefined);
      // 401 is normal for unauthenticated guests, so show sign-in screen instead of generic error
      if (failure.response?.status !== 401 && failure.response?.status !== 403) {
        setError(failure.message || 'Unable to connect to workspace server.');
      }
    } finally { setLoading(false); }
  }
  useEffect(() => { if (!isJourneyDemo) void refresh(); }, []);
  if (isJourneyDemo) return <Outlet />;
  if (loading) return <div className="fs-auth" role="status">Opening your workspace…</div>;
  if (error) return <div className="fs-auth"><div className="fs-card"><p role="alert">{error}</p><button className="fs-button" onClick={refresh}>Try again</button></div></div>;
  return <Session.Provider value={{ user, refresh }}>{user ? <Outlet /> : <SignIn />}</Session.Provider>;
}

function SignIn() {
  const { refresh } = useContext(Session);
  const [register, setRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      if (register) await accountApi.signup(name, email, password);
      else await accountApi.login(email, password);
      await refresh();
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Please try again.'); }
    finally { setBusy(false); }
  }
  return <div className="fs-auth">
    <section className="fs-auth-intro"><ShieldCheck size={42} /><h1>FinSahayak</h1>
      <h2>Make your next financial step a clear one.</h2>
      <p>Keep your requests and documents together. See what’s missing and get help with your next step.</p>
    </section>
    <form className="fs-card fs-form" onSubmit={submit}>
      <h2>{register ? 'Create your account' : 'Welcome back'}</h2>
      <p>{register ? 'Save your cases and pick up where you left off.' : 'Sign in to your personal workspace.'}</p>
      {error && <p role="alert">{error}</p>}
      {register && <label>Your name<input required value={name} onChange={e => setName(e.target.value)} autoComplete="name" maxLength={80} /></label>}
      <label>Email address<input type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" /></label>
      <label>Password<input type="password" required minLength={10} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} autoComplete={register ? 'new-password' : 'current-password'} /></label>
      {register && <p>Use at least 10 characters.</p>}
      <button className="fs-button" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
      <button type="button" className="fs-button secondary" onClick={() => { setRegister(!register); setError(''); }}>
        {register ? 'Already have an account? Sign in' : 'New here? Create an account'}
      </button>
    </form>
  </div>;
}

export function AccountMenu() {
  const { user, refresh } = useContext(Session);
  const [error, setError] = useState('');
  if (!user) return null;
  return <div className="fs-account">
    <span>{user.name}</span>
    <button className="fs-button secondary" onClick={async () => {
      try { await accountApi.logout(); await refresh(); }
      catch { setError('Unable to sign out. Please retry.'); }
    }}>Sign out</button>
    {error && <span role="alert">{error}</span>}
  </div>;
}
