import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Alert } from '../components/Badges';
import { AuthShell } from './LoginPage';

const TIERS = [
  ['L1', 'First line', 'Password resets, installs, how-to'],
  ['L2', 'Specialist', 'Hardware, network, deeper faults'],
  ['L3', 'Expert', 'Security and infrastructure'],
];

export default function RegisterPage() {
  const { user, ready, register } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState('user');
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    dept_id: '',
    support_tier: 'L1',
    specialization: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api('/departments', { auth: false })
      .then((data) => setDepartments(data.departments || []))
      .catch((err) => setError(err.message));
  }, []);

  if (!ready) return null;
  if (user) return <Navigate to="/" replace />;

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const base = { role, full_name: form.full_name, email: form.email, password: form.password };
      const payload = role === 'user'
        ? { ...base, dept_id: Number(form.dept_id) }
        : { ...base, support_tier: form.support_tier, specialization: form.specialization };
      await register(payload);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell>
      <h2 className="text-3xl font-bold">Create your account</h2>
      <p className="mt-2 text-[15px] text-muted">You’ll be signed in as soon as it’s created.</p>

      <div className="mt-7 grid grid-cols-2 gap-1 rounded-xl bg-white p-1 ring-1 ring-line" role="radiogroup" aria-label="Account type">
        {[['user', 'I need IT help'], ['agent', 'I work in IT']].map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={role === value}
            onClick={() => setRole(value)}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${role === value ? 'bg-pine-900 text-white' : 'text-muted hover:text-ink'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <label className="label">
          Full name
          <input name="full_name" required minLength={2} autoComplete="name" value={form.full_name} onChange={update} className="field" />
        </label>
        <label className="label">
          Work email
          <input name="email" type="email" required autoComplete="email" value={form.email} onChange={update} className="field" placeholder="name@company.com" />
        </label>
        <label className="label">
          Password
          <span className="relative mt-1.5 block">
            <input name="password" type={showPassword ? 'text' : 'password'} required minLength={6} autoComplete="new-password" value={form.password} onChange={update} className="field mt-0 pr-16" />
            <button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute inset-y-0 right-0 px-3 text-xs font-semibold text-pine-700">
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </span>
          <span className="mt-1 block text-xs font-normal text-muted">At least 6 characters.</span>
        </label>

        {role === 'user' ? (
          <label className="label">
            Department
            <select name="dept_id" required value={form.dept_id} onChange={update} className="field">
              <option value="">Choose your department</option>
              {departments.map((dept) => (
                <option key={dept.dept_id} value={dept.dept_id}>
                  {dept.dept_name} ({dept.location})
                </option>
              ))}
            </select>
          </label>
        ) : (
          <>
            <fieldset>
              <legend className="label">Support tier</legend>
              <div className="mt-1.5 grid gap-2 sm:grid-cols-3">
                {TIERS.map(([tier, name, hint]) => (
                  <label key={tier} className={`cursor-pointer rounded-xl border bg-white p-3 transition ${form.support_tier === tier ? 'border-pine-600 ring-4 ring-pine-600/10' : 'border-line hover:border-pine-600/40'}`}>
                    <input type="radio" name="support_tier" value={tier} checked={form.support_tier === tier} onChange={update} className="sr-only" />
                    <span className="font-display text-sm font-bold">{tier} · {name}</span>
                    <span className="mt-1 block text-xs leading-snug text-muted">{hint}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="label">
              What you specialize in
              <input name="specialization" required value={form.specialization} onChange={update} placeholder="e.g. Network & VPN" className="field" />
            </label>
          </>
        )}

        <Alert>{error}</Alert>

        <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="mt-6 text-sm text-muted">
        Already have an account? <Link to="/login" className="font-semibold text-pine-700 hover:underline">Sign in</Link>
      </p>
    </AuthShell>
  );
}
