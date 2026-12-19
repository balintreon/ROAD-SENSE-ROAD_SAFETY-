import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Loader2, Lock } from 'lucide-react';
import Logo from '../components/Logo';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation() as { state?: { from?: string } };
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={loc.state?.from || '/dashboard'} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await login(identifier, password);
      nav(loc.state?.from || '/dashboard', { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally { setBusy(false); }
  }

  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <div className="hidden flex-col justify-between bg-burgundy p-12 text-cream md:flex">
        <Logo light />
        <div>
          <h1 className="font-display text-5xl font-semibold leading-tight">Smarter Roads.<br /><span className="italic text-gold-300">Safer Journeys.</span></h1>
          <p className="mt-4 max-w-sm text-cream/75">Admin access to live sensor telemetry, detection reports and device management.</p>
        </div>
        <p className="text-xs text-cream/50">Accounts are created by the system administrator (npm run create-admin).</p>
      </div>
      <div className="flex items-center justify-center px-6 py-12">
        <form onSubmit={submit} className="w-full max-w-sm">
          <div className="mb-8 md:hidden"><Logo /></div>
          <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-burgundy/10"><Lock className="h-5 w-5 text-burgundy" /></div>
          <h2 className="font-display text-3xl font-semibold">Admin sign in</h2>
          <p className="mt-1 text-sm text-charcoal-400">Use your Road Sense administrator account.</p>
          <div className="mt-8 space-y-4">
            <div>
              <label className="label" htmlFor="id">Username or email</label>
              <input id="id" className="input" autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required minLength={3} />
            </div>
            <div>
              <label className="label" htmlFor="pw">Password</label>
              <input id="pw" type="password" className="input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            {error && <p className="rounded-xl bg-burgundy-50 px-3 py-2 text-sm text-burgundy" role="alert">{error}</p>}
            <button className="btn-primary w-full py-3" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Sign in</button>
          </div>
        </form>
      </div>
    </div>
  );
}
