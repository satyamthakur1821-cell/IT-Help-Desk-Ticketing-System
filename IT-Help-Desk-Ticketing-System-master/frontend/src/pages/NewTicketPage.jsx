import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Alert, PageHeader, PriorityBadge, SlaRing } from '../components/Badges';
import { hoursLabel } from '../utils/format';

const PRIORITIES = [
  ['Low', 'Annoying, but I can work'],
  ['Medium', 'Slowing me down'],
  ['High', 'I can’t do part of my job'],
  ['Critical', 'I can’t work at all, or it’s a security risk'],
];

export default function NewTicketPage() {
  const { user } = useAuth();
  const agent = user?.role === 'agent';
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [assets, setAssets] = useState([]);
  const [users, setUsers] = useState([]);
  const [agents, setAgents] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    priority: 'Medium',
    category_id: '',
    asset_id: '',
    requester_id: '',
    agent_id: '',
  });

  useEffect(() => {
    const fail = (err) => setError(err.message);
    api('/categories').then((data) => setCategories(data.categories || [])).catch(fail);
    api('/sla-policies').then((data) => setPolicies(data.policies || [])).catch(() => {});
    api('/assets').then((data) => setAssets(data.assets || [])).catch(fail);
    if (agent) {
      api('/users').then((data) => setUsers(data.users || [])).catch(fail);
      api('/agents').then((data) => setAgents(data.agents || [])).catch(fail);
    }
  }, [agent]);

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  const target = useMemo(() => policies.find(
    (p) => String(p.category_id) === form.category_id && p.priority === form.priority
  ), [policies, form.category_id, form.priority]);

  // Agents raising a ticket for someone see that person's devices first.
  const assetOptions = useMemo(() => {
    if (!agent || !form.requester_id) return assets;
    const id = Number(form.requester_id);
    return [...assets].sort((a, b) => (b.assigned_user_id === id) - (a.assigned_user_id === id));
  }, [assets, agent, form.requester_id]);

  async function onSubmit(event) {
    event.preventDefault();
    if (!form.category_id) {
      setError('Choose what kind of problem this is.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const body = {
        title: form.title,
        description: form.description,
        priority: form.priority,
        category_id: Number(form.category_id),
        asset_id: form.asset_id ? Number(form.asset_id) : null,
      };
      if (agent) {
        body.requester_id = Number(form.requester_id);
        body.agent_id = form.agent_id ? Number(form.agent_id) : null;
      }
      const data = await api('/tickets', { method: 'POST', body });
      navigate(`/tickets/${data.ticket.ticket_id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-[920px]">
      <PageHeader
        title={agent ? 'Raise a ticket' : 'Report a problem'}
        subtitle={agent ? 'Log a request on behalf of an employee.' : 'Tell us what’s wrong and we’ll route it to the right person.'}
      />
      <form onSubmit={onSubmit} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="panel space-y-6 p-6 sm:p-7">
          {agent && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="label">
                On behalf of
                <select name="requester_id" required value={form.requester_id} onChange={update} className="field">
                  <option value="">Choose an employee</option>
                  {users.map((person) => (
                    <option key={person.user_id} value={person.user_id}>{person.full_name} ({person.dept_name})</option>
                  ))}
                </select>
              </label>
              <label className="label">
                Owner
                <select name="agent_id" value={form.agent_id} onChange={update} className="field">
                  <option value="">Leave unassigned</option>
                  {agents.map((person) => (
                    <option key={person.agent_id} value={person.agent_id}>{person.agent_name} ({person.support_tier}, {person.active_load} open)</option>
                  ))}
                </select>
              </label>
            </div>
          )}

          <fieldset>
            <legend className="label">What kind of problem is it?</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((category) => {
                const active = form.category_id === String(category.category_id);
                return (
                  <label key={category.category_id} className={`cursor-pointer rounded-xl border p-3 transition ${active ? 'border-pine-600 bg-pine-50 ring-4 ring-pine-600/10' : 'border-line bg-white hover:border-pine-600/40'}`}>
                    <input type="radio" name="category_id" value={category.category_id} checked={active} onChange={update} className="sr-only" />
                    <span className="block text-sm font-semibold">{category.category_name}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-muted">{category.description}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <label className="label">
            Short summary
            <input name="title" required minLength={3} maxLength={200} value={form.title} onChange={update} className="field" placeholder="e.g. Laptop won’t connect to office Wi-Fi" />
          </label>
          <label className="label">
            What’s happening?
            <textarea name="description" required minLength={10} rows={5} value={form.description} onChange={update} className="field leading-relaxed" placeholder="What were you doing, what did you expect, and what happened instead? Include any error message." />
            <span className="mt-1 block text-xs font-normal text-muted">At least 10 characters.</span>
          </label>

          <fieldset>
            <legend className="label">How much is it affecting your work?</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {PRIORITIES.map(([value, hint]) => {
                const active = form.priority === value;
                return (
                  <label key={value} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${active ? 'border-pine-600 bg-pine-50 ring-4 ring-pine-600/10' : 'border-line bg-white hover:border-pine-600/40'}`}>
                    <input type="radio" name="priority" value={value} checked={active} onChange={update} className="sr-only" />
                    <span className="pt-0.5"><PriorityBadge priority={value} /></span>
                    <span className="text-xs leading-snug text-muted">{hint}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <label className="label">
            Affected device <span className="font-normal text-muted">(optional)</span>
            <select name="asset_id" value={form.asset_id} onChange={update} className="field">
              <option value="">No specific device</option>
              {assetOptions.map((asset) => (
                <option key={asset.asset_id} value={asset.asset_id}>
                  {asset.asset_tag}: {asset.model}{agent && asset.assigned_user_name ? ` (${asset.assigned_user_name})` : ''}
                </option>
              ))}
            </select>
          </label>

          <Alert>{error}</Alert>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={submitting} className="btn-primary">{submitting ? 'Creating…' : 'Create ticket'}</button>
            <Link to="/tickets" className="btn-quiet">Cancel</Link>
          </div>
        </div>

        <aside className="panel p-6 lg:sticky lg:top-8">
          <SlaRing elapsed={0} limit={1} size={56} stroke={6} label={false} />
          <h2 className="mt-4 text-base font-bold">Time target</h2>
          {target ? (
            <p className="mt-1 text-sm leading-relaxed text-muted">
              We aim to fix a <b className="text-ink">{form.priority.toLowerCase()}</b> {target.category_name.toLowerCase()} problem within{' '}
              <b className="font-display text-ink">{hoursLabel(target.sla_hours)}</b>. The clock starts when you create the ticket.
            </p>
          ) : (
            <p className="mt-1 text-sm leading-relaxed text-muted">Pick a problem type and impact to see how quickly IT aims to fix it.</p>
          )}
        </aside>
      </form>
    </div>
  );
}
