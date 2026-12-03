import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { DEMO_ACCOUNTS } from '../utils/format';
import { Alert, Avatar, PriorityBadge, SlaRing } from '../components/Badges';

const PREVIEW = [
  { title: 'VPN disconnects every few minutes', who: 'Ananya Iyer', priority: 'High', elapsed: 4.2, limit: 6 },
  { title: 'Outlook crashes on calendar', who: 'Priya Sharma', priority: 'Medium', elapsed: 5, limit: 24 },
  { title: 'Laptop will not power on', who: 'Aarav Mehta', priority: 'Critical', elapsed: 5.1, limit: 4 },
];

export function AuthShell({ children }) {
  return (
    <div className="grid min-h-screen bg-mist lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <section className="relative hidden overflow-hidden bg-pine-900 text-white lg:flex lg:flex-col lg:justify-between lg:p-14">
        <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: 'radial-gradient(90% 70% at 100% 100%, rgb(55 201 167 / 0.18), transparent 60%), radial-gradient(60% 50% at 0% 0%, rgb(255 255 255 / 0.06), transparent 70%)' }} />
        <div className="relative flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-pine-950 ring-1 ring-white/10">
            <SlaRing elapsed={2} limit={3} size={26} stroke={3.5} label={false} />
          </span>
          <span className="font-display text-lg font-bold">Help Desk</span>
        </div>

        <div className="relative">
          <h1 className="max-w-md font-display text-[52px] font-bold leading-[1.02] tracking-[-0.035em]">
            Every request, on the clock.
          </h1>
          <p className="mt-5 max-w-sm text-base leading-relaxed text-white/70">
            Raise an IT issue, follow it to fixed, and see exactly how long it has waited against its service target.
          </p>

          <ul className="mt-10 max-w-md space-y-2.5" aria-label="Example queue">
            {PREVIEW.map((row, index) => (
              <li
                key={row.title}
                className="settle flex items-center gap-4 rounded-2xl bg-white/[0.06] p-3.5 ring-1 ring-white/10 backdrop-blur"
                style={{ animationDelay: `${150 + index * 110}ms` }}
              >
                <span className="rounded-full bg-white p-1">
                  <SlaRing elapsed={row.elapsed} limit={row.limit} size={38} stroke={4} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{row.title}</p>
                  <p className="mt-0.5 text-xs text-white/55">{row.who}</p>
                </div>
                <span className="rounded-lg bg-white px-2 py-1"><PriorityBadge priority={row.priority} /></span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-white/40">The ring fills as a ticket uses up its SLA. Red means it’s past due.</p>
      </section>

      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-[420px]">{children}</div>
      </section>
    </div>
  );
}

export default function LoginPage() {
  const { user, ready, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!ready) return null;
  if (user) return <Navigate to="/" replace />;

  function fill(demo) {
    setEmail(demo.email);
    setPassword(demo.password);
    setError('');
  }

  async function onSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login({ email, password });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell>
      <h2 className="text-3xl font-bold">Sign in</h2>
      <p className="mt-2 text-[15px] text-muted">Employees and IT staff use the same sign-in. We’ll open the right workspace for you.</p>

      <form onSubmit={onSubmit} className="mt-8 space-y-4">
        <label className="label" htmlFor="email">
          Work email
          <input id="email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} className="field" placeholder="name@company.com" />
        </label>

        <label className="label" htmlFor="password">
          Password
          <span className="relative mt-1.5 block">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="field mt-0 pr-16"
            />
            <button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute inset-y-0 right-0 px-3 text-xs font-semibold text-pine-700 hover:text-pine-900">
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </span>
        </label>

        <Alert>{error}</Alert>

        <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <div className="mt-9">
        <p className="text-[13px] font-semibold text-ink">Try a demo account</p>
        <div className="mt-3 grid gap-2">
          {DEMO_ACCOUNTS.map((demo) => (
            <button
              key={demo.key}
              type="button"
              onClick={() => fill(demo)}
              className={`flex items-center gap-3 rounded-xl border bg-white px-3 py-2.5 text-left transition hover:border-pine-600/40 ${email === demo.email ? 'border-pine-600 ring-4 ring-pine-600/10' : 'border-line'}`}
            >
              <Avatar name={demo.person} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{demo.label}</span>
                <span className="block truncate text-xs text-muted">{demo.email}</span>
              </span>
              <span className="text-xs font-semibold text-pine-700">Use</span>
            </button>
          ))}
        </div>
      </div>

      <p className="mt-8 text-sm text-muted">
        New to the help desk? <Link to="/register" className="font-semibold text-pine-700 hover:underline">Create an account</Link>
      </p>
    </AuthShell>
  );
}
