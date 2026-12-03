import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  Alert, Avatar, EmptyState, PageHeader, PriorityBadge, Skeleton, SlaRing, StatusBadge, Toast,
} from '../components/Badges';
import { Icon } from '../components/Layout';
import { hoursLabel, ticketNo, timeAgo } from '../utils/format';

const STATUSES = ['Open', 'In Progress', 'Pending', 'Resolved', 'Closed'];
const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
const DONE = ['Resolved', 'Closed'];

export default function TicketsPage() {
  const { user } = useAuth();
  const agent = user?.role === 'agent';
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [tickets, setTickets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [loading, setLoading] = useState(true);
  const [confirm, setConfirm] = useState(null);

  const status = params.get('status') || '';
  const priority = params.get('priority') || '';
  const categoryId = params.get('category') || '';
  const onlyBreached = params.get('sla') === 'breached';

  function setParam(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  useEffect(() => {
    api('/categories').then((data) => setCategories(data.categories || [])).catch(() => {});
    api('/tickets')
      .then((data) => setTickets(data.tickets || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const counts = useMemo(() => {
    const map = { '': tickets.length };
    STATUSES.forEach((s) => { map[s] = tickets.filter((t) => t.status === s).length; });
    return map;
  }, [tickets]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (status && t.status !== status) return false;
      if (priority && t.priority !== priority) return false;
      if (categoryId && String(t.category_id) !== categoryId) return false;
      if (onlyBreached && !Number(t.sla_breached)) return false;
      if (term) {
        const hay = [t.title, t.requester_name, t.asset_tag, t.asset_model, t.agent_name, t.category_name, `#${t.ticket_id}`]
          .filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [tickets, status, priority, categoryId, onlyBreached, search]);

  async function remove(ticket) {
    setConfirm(null);
    try {
      await api(`/tickets/${ticket.ticket_id}`, { method: 'DELETE' });
      setTickets((list) => list.filter((t) => t.ticket_id !== ticket.ticket_id));
      setToast(`Ticket ${ticketNo(ticket.ticket_id)} deleted`);
    } catch (err) {
      setError(err.message);
    }
  }

  const clearToast = useCallback(() => setToast(''), []);
  const filtersOn = status || priority || categoryId || onlyBreached || search;

  return (
    <div>
      <PageHeader
        title={agent ? 'Tickets' : 'My tickets'}
        subtitle={agent ? 'Every request across all queues.' : 'Report a problem and follow it until it’s fixed.'}
        action={<Link to="/tickets/new" className="btn-primary"><Icon name="plus" className="h-4 w-4" /> New ticket</Link>}
      />
      <Alert>{error}</Alert>

      <div className="mb-4 flex gap-1 overflow-x-auto rounded-xl bg-white p-1 ring-1 ring-line" role="tablist" aria-label="Filter by status">
        {['', ...STATUSES].map((s) => (
          <button
            key={s || 'all'}
            type="button"
            role="tab"
            aria-selected={status === s}
            onClick={() => setParam('status', s)}
            className={`flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${status === s ? 'bg-pine-900 text-white' : 'text-muted hover:bg-mist hover:text-ink'}`}
          >
            {s || 'All'}
            <span className={`rounded-md px-1.5 text-xs ${status === s ? 'bg-white/15' : 'bg-mist'}`}>{counts[s] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="relative min-w-[240px] flex-1">
          <span className="sr-only">Search tickets</span>
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" strokeLinecap="round" /></svg>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by title, person, device or #number" className="field mt-0 pl-9" />
        </label>
        <select value={priority} onChange={(event) => setParam('priority', event.target.value)} className="field mt-0 w-auto" aria-label="Priority">
          <option value="">Any priority</option>
          {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
        </select>
        <select value={categoryId} onChange={(event) => setParam('category', event.target.value)} className="field mt-0 w-auto" aria-label="Category">
          <option value="">Any category</option>
          {categories.map((c) => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}
        </select>
        <label className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-semibold transition ${onlyBreached ? 'border-breach/40 bg-breach-soft text-breach' : 'border-line bg-white text-muted hover:text-ink'}`}>
          <input type="checkbox" checked={onlyBreached} onChange={(event) => setParam('sla', event.target.checked ? 'breached' : '')} className="accent-[var(--color-breach)]" />
          Past SLA only
        </label>
        {filtersOn && (
          <button type="button" onClick={() => { setSearch(''); setParams({}, { replace: true }); }} className="text-sm font-semibold text-pine-700 hover:underline">
            Clear filters
          </button>
        )}
      </div>

      <ul className="space-y-3 md:hidden">
        {visible.map((ticket) => (
          <li key={ticket.ticket_id}>
            <Link to={`/tickets/${ticket.ticket_id}`} className="panel flex gap-3 p-4">
              <SlaRing elapsed={ticket.elapsed_hours} limit={ticket.sla_hours} done={DONE.includes(ticket.status)} size={40} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug">{ticket.title}</p>
                <p className="mt-0.5 truncate text-xs text-muted">{ticketNo(ticket.ticket_id)} · {ticket.category_name} · {timeAgo(ticket.created_at)}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-3">
                  <StatusBadge status={ticket.status} />
                  <PriorityBadge priority={ticket.priority} />
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      <div className={`panel overflow-hidden ${visible.length ? 'hidden md:block' : ''}`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-sm">
            <thead className="border-b border-line bg-mist/60">
              <tr>
                <th className="th w-16">SLA</th>
                <th className="th">Ticket</th>
                {agent && <th className="th">Requester</th>}
                <th className="th">Priority</th>
                <th className="th">Status</th>
                <th className="th">Owner</th>
                <th className="th">Opened</th>
                <th className="th w-12"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {loading && [0, 1, 2, 3].map((n) => (
                <tr key={n} className="border-b border-line"><td colSpan={8} className="px-4 py-4"><Skeleton className="h-8" /></td></tr>
              ))}
              {visible.map((ticket) => {
                const done = DONE.includes(ticket.status);
                const canDelete = agent || ticket.status === 'Open';
                return (
                  <tr
                    key={ticket.ticket_id}
                    onClick={() => navigate(`/tickets/${ticket.ticket_id}`)}
                    className="cursor-pointer border-b border-line transition last:border-0 hover:bg-mist/60"
                  >
                    <td className="px-4 py-3" title={`${hoursLabel(ticket.elapsed_hours)} of ${hoursLabel(ticket.sla_hours)}`}>
                      <SlaRing elapsed={ticket.elapsed_hours} limit={ticket.sla_hours} done={done} />
                    </td>
                    <td className="max-w-[340px] px-4 py-3">
                      <Link to={`/tickets/${ticket.ticket_id}`} onClick={(event) => event.stopPropagation()} className="block truncate font-semibold hover:text-pine-700">
                        {ticket.title}
                      </Link>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {ticketNo(ticket.ticket_id)} · {ticket.category_name}{ticket.asset_tag ? ` · ${ticket.asset_tag}` : ''}
                      </p>
                    </td>
                    {agent && (
                      <td className="px-4 py-3">
                        <p className="font-medium">{ticket.requester_name}</p>
                        <p className="text-xs text-muted">{ticket.dept_name}</p>
                      </td>
                    )}
                    <td className="px-4 py-3"><PriorityBadge priority={ticket.priority} /></td>
                    <td className="px-4 py-3"><StatusBadge status={ticket.status} /></td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {ticket.agent_name ? (
                        <span className="flex items-center gap-2"><Avatar name={ticket.agent_name} size="h-6 w-6" /> {ticket.agent_name}</span>
                      ) : (
                        <span className="text-amber-700">Unassigned</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted">{timeAgo(ticket.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      {canDelete && (
                        <button
                          type="button"
                          onClick={(event) => { event.stopPropagation(); setConfirm(ticket); }}
                          className="rounded-lg p-1.5 text-muted transition hover:bg-breach-soft hover:text-breach"
                          aria-label={`Delete ticket ${ticketNo(ticket.ticket_id)}`}
                        >
                          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!loading && !visible.length && (
          tickets.length ? (
            <EmptyState title="No tickets match these filters">Try a different status or clear the filters.</EmptyState>
          ) : (
            <EmptyState title="No tickets yet">
              {agent ? 'New requests will show up here.' : 'When something isn’t working, raise a ticket and IT will pick it up.'}
              <div className="mt-4"><Link to="/tickets/new" className="btn-primary">Raise a ticket</Link></div>
            </EmptyState>
          )
        )}
      </div>

      {confirm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-pine-950/50 px-4 backdrop-blur-sm" onClick={() => setConfirm(null)}>
          <div className="pop w-full max-w-sm rounded-2xl bg-white p-6 shadow-[var(--shadow-lift)]" role="alertdialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            <h2 className="text-xl font-bold">Delete ticket {ticketNo(confirm.ticket_id)}?</h2>
            <p className="mt-2 text-sm text-muted">“{confirm.title}” and its conversation will be removed for good.</p>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirm(null)} className="btn-quiet" autoFocus>Keep it</button>
              <button type="button" onClick={() => remove(confirm)} className="btn-primary bg-breach hover:bg-red-700">Delete ticket</button>
            </div>
          </div>
        </div>
      )}
      <Toast message={toast} onDone={clearToast} />
    </div>
  );
}
