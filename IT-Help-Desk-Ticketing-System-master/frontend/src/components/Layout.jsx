import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Badges';

const icons = {
  dashboard: <path d="M4 13h6V4H4zM14 20h6v-9h-6zM14 4v4h6V4zM4 20h6v-4H4z" />,
  tickets: (
    <>
      <path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z" />
      <path d="M14 5v12" strokeDasharray="2 2.2" />
    </>
  ),
  assets: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </>
  ),
  agents: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5" />
      <path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.7 3 2.5 3.5 5.2" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  key: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="m11 12 9-9M17 6l3 3M15 8l2 2" />
    </>
  ),
  out: <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l4-4-4-4M14 12H4" />,
};

export function Icon({ name, className = 'h-[18px] w-[18px]' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {icons[name]}
    </svg>
  );
}

const linkClass = ({ isActive }) =>
  `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
    isActive ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'
  }`;

function DatabaseStatus() {
  const [state, setState] = useState('checking');
  const [engine, setEngine] = useState('');
  useEffect(() => {
    let alive = true;
    const check = () => api('/health', { auth: false })
      .then((data) => {
        if (!alive) return;
        setEngine(data.engine === 'mysql' ? 'MySQL' : 'MongoDB');
        setState(data.database === 'up' ? 'up' : 'down');
      })
      .catch(() => alive && setState('down'));
    check();
    const timer = setInterval(check, 30000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);
  const tone = { up: 'bg-pine-400', down: 'bg-breach', checking: 'bg-amber' }[state];
  const name = engine || 'Database';
  const label = { up: `${name} connected`, down: `${name} offline`, checking: 'Checking database' }[state];
  return (
    <p className="flex items-center gap-2 text-xs text-white/50">
      <span className={`h-1.5 w-1.5 rounded-full ${tone} ${state === 'up' ? 'shadow-[0_0_0_3px_rgb(55_201_167/0.2)]' : ''}`} />
      {label}
    </p>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const agent = user?.role === 'agent';
  const [showPassword, setShowPassword] = useState(false);

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  const links = agent
    ? [
        ['/', 'Dashboard', 'dashboard'],
        ['/tickets', 'Tickets', 'tickets'],
        ['/assets', 'Assets', 'assets'],
        ['/agents', 'Team & SLA', 'agents'],
      ]
    : [
        ['/', 'My tickets', 'tickets'],
        ['/assets', 'My devices', 'assets'],
      ];

  const roleLabel = user?.is_admin ? 'IT admin' : agent ? `IT agent · ${user?.support_tier}` : user?.dept_name || 'Employee';

  return (
    <div className="min-h-screen lg:flex">
      <aside className="relative flex flex-col bg-pine-900 text-white lg:fixed lg:inset-y-0 lg:left-0 lg:w-[248px]">
        <div className="pointer-events-none absolute inset-0 opacity-60" style={{ backgroundImage: 'radial-gradient(120% 60% at 0% 0%, rgb(55 201 167 / 0.14), transparent 60%)' }} />
        <div className="relative flex items-center justify-between gap-3 px-5 py-5">
          <Link to="/" className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-pine-950 ring-1 ring-white/10">
              <svg viewBox="0 0 32 32" className="h-6 w-6" aria-hidden="true">
                <circle cx="16" cy="16" r="9" fill="none" stroke="rgb(255 255 255 / 0.15)" strokeWidth="3" />
                <circle cx="16" cy="16" r="9" fill="none" stroke="var(--color-pine-400)" strokeWidth="3" strokeDasharray="40 57" strokeLinecap="round" transform="rotate(-90 16 16)" />
              </svg>
            </span>
            <span>
              <span className="block font-display text-[17px] font-bold leading-none">Help Desk</span>
              <span className="mt-1 block text-xs text-white/50">IT service workspace</span>
            </span>
          </Link>
          <div className="flex gap-1 lg:hidden">
            <button type="button" onClick={() => setShowPassword(true)} className="rounded-lg p-2 text-white/60 hover:bg-white/10 hover:text-white" aria-label="Change password">
              <Icon name="key" />
            </button>
            <button type="button" onClick={handleLogout} className="rounded-lg p-2 text-white/60 hover:bg-white/10 hover:text-white" aria-label="Sign out">
              <Icon name="out" />
            </button>
          </div>
        </div>

        <nav className="relative flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible lg:pb-0 lg:pt-3" aria-label="Main">
          {links.map(([to, label, icon]) => (
            <NavLink key={to} to={to} end={to === '/'} className={linkClass}>
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute -left-3 top-2 bottom-2 hidden w-[3px] rounded-r bg-pine-400 lg:block" />}
                  <Icon name={icon} />
                  <span className="whitespace-nowrap">{label}</span>
                </>
              )}
            </NavLink>
          ))}
          <Link to="/tickets/new" className="flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-semibold text-pine-400 hover:bg-white/5 lg:mt-3">
            <Icon name="plus" />
            New ticket
          </Link>
        </nav>

        <div className="relative mt-auto hidden space-y-4 p-4 lg:block">
          <DatabaseStatus />
          <div className="rounded-2xl bg-pine-950/60 p-3 ring-1 ring-white/10">
            <div className="flex items-center gap-3">
              <Avatar name={user?.name} size="h-9 w-9" tone="light" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{user?.name}</p>
                <p className="truncate text-xs text-white/50">{roleLabel}</p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-1.5">
              <button type="button" onClick={() => setShowPassword(true)} className="flex items-center justify-center gap-1.5 rounded-lg bg-white/5 py-1.5 text-xs font-medium text-white/75 hover:bg-white/10 hover:text-white">
                <Icon name="key" className="h-3.5 w-3.5" /> Password
              </button>
              <button type="button" onClick={handleLogout} className="flex items-center justify-center gap-1.5 rounded-lg bg-white/5 py-1.5 text-xs font-medium text-white/75 hover:bg-white/10 hover:text-white">
                <Icon name="out" className="h-3.5 w-3.5" /> Sign out
              </button>
            </div>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1 lg:ml-[248px]">
        <main className="mx-auto max-w-[1320px] px-4 py-7 sm:px-6 lg:px-10 lg:py-10">
          <Outlet />
        </main>
      </div>

      {showPassword && <PasswordDialog onClose={() => setShowPassword(false)} />}
    </div>
  );
}

function PasswordDialog({ onClose }) {
  const [form, setForm] = useState({ current_password: '', new_password: '', confirm: '' });
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function onSubmit(event) {
    event.preventDefault();
    setError('');
    if (form.new_password !== form.confirm) {
      setError('The new passwords don’t match.');
      return;
    }
    setSaving(true);
    try {
      await api('/auth/password', {
        method: 'PUT',
        body: { current_password: form.current_password, new_password: form.new_password },
      });
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const field = (key, label, extra = {}) => (
    <label className="label">
      {label}
      <input
        type="password"
        value={form[key]}
        onChange={(event) => setForm({ ...form, [key]: event.target.value })}
        className="field"
        required
        {...extra}
      />
    </label>
  );

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-pine-950/50 px-4 backdrop-blur-sm" onClick={onClose}>
      <form
        onSubmit={onSubmit}
        onClick={(event) => event.stopPropagation()}
        className="pop w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-[var(--shadow-lift)]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pw-title"
      >
        <h2 id="pw-title" className="text-xl font-bold">Change password</h2>
        {done ? (
          <p className="rounded-xl bg-pine-50 px-4 py-3 text-sm text-pine-900">Password changed. Use the new one next time you sign in.</p>
        ) : (
          <>
            {field('current_password', 'Current password', { autoFocus: true, autoComplete: 'current-password' })}
            {field('new_password', 'New password', { minLength: 6, autoComplete: 'new-password' })}
            {field('confirm', 'Repeat new password', { minLength: 6, autoComplete: 'new-password' })}
            <p className="text-xs text-muted">At least 6 characters.</p>
            {error && <p className="rounded-lg bg-breach-soft px-3 py-2 text-sm text-red-900">{error}</p>}
          </>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="btn-quiet">{done ? 'Close' : 'Cancel'}</button>
          {!done && (
            <button disabled={saving} className="btn-primary">{saving ? 'Changing…' : 'Change password'}</button>
          )}
        </div>
      </form>
    </div>
  );
}
