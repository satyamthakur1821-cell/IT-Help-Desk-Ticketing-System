import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  Alert, Avatar, PriorityBadge, Skeleton, SlaRing, StatusBadge, TierBadge, Toast, slaState,
} from '../components/Badges';
import { formatWhen, hoursLabel, ticketNo, timeAgo } from '../utils/format';

const STATUSES = ['Open', 'In Progress', 'Pending', 'Resolved', 'Closed'];

export default function TicketDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const agent = user?.role === 'agent';
  const [ticket, setTicket] = useState(null);
  const [comments, setComments] = useState([]);
  const [agents, setAgents] = useState([]);
  const [status, setStatus] = useState('Open');
  const [agentId, setAgentId] = useState('');
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [saving, setSaving] = useState(false);
  const [posting, setPosting] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    setTicket(null);
    setError('');
    api(`/tickets/${id}`)
      .then((data) => {
        setTicket(data.ticket);
        setComments(data.comments || []);
        setStatus(data.ticket.status);
        setAgentId(data.ticket.agent_id ? String(data.ticket.agent_id) : '');
      })
      .catch((err) => setError(err.message));
    if (agent) {
      api('/agents').then((data) => setAgents(data.agents || [])).catch((err) => setError(err.message));
    }
  }, [id, agent]);

  async function saveTicket(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      const data = await api(`/tickets/${id}`, {
        method: 'PATCH',
        body: { status, agent_id: agentId ? Number(agentId) : null },
      });
      setTicket(data.ticket);
      setToast('Changes saved');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function addComment(event) {
    event.preventDefault();
    if (!comment.trim()) return;
    setError('');
    setPosting(true);
    try {
      const data = await api(`/tickets/${id}/comments`, { method: 'POST', body: { comment_text: comment } });
      setComments((current) => [...current, data.comment]);
      setComment('');
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
    } catch (err) {
      setError(err.message);
    } finally {
      setPosting(false);
    }
  }

  const clearToast = useCallback(() => setToast(''), []);
  const dirty = ticket && (status !== ticket.status || agentId !== (ticket.agent_id ? String(ticket.agent_id) : ''));

  if (!ticket && !error) {
    return (
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Skeleton className="h-[480px]" />
        <Skeleton className="h-80" />
      </div>
    );
  }

  const done = ticket && ['Resolved', 'Closed'].includes(ticket.status);
  const sla = ticket ? slaState(ticket.elapsed_hours, ticket.sla_hours) : null;
  const remaining = ticket ? Number(ticket.sla_hours) - Number(ticket.elapsed_hours) : 0;
  const slaLine = !ticket ? '' : done
    ? (Number(ticket.sla_breached) ? `Closed ${hoursLabel(-remaining)} past target` : `Closed with ${hoursLabel(remaining)} to spare`)
    : remaining >= 0 ? `${hoursLabel(remaining)} left before it’s due` : `${hoursLabel(-remaining)} past due`;

  return (
    <div>
      <Link to="/tickets" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        All tickets
      </Link>
      <div className="mt-4"><Alert>{error}</Alert></div>

      {ticket && (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-6">
            <section className="panel p-6 sm:p-7">
              <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
                <span className="font-display font-bold text-ink">{ticketNo(ticket.ticket_id)}</span>
                <StatusBadge status={ticket.status} />
                <PriorityBadge priority={ticket.priority} />
                <span>Opened {timeAgo(ticket.created_at)}</span>
              </div>
              <h1 className="mt-3 text-[28px] font-bold leading-tight">{ticket.title}</h1>
              <p className="mt-4 max-w-[70ch] whitespace-pre-wrap text-[15px] leading-relaxed text-ink/80">{ticket.description}</p>

              <dl className="mt-7 grid gap-x-6 gap-y-4 border-t border-line pt-5 text-sm sm:grid-cols-3">
                <Meta label="Requester">
                  <span className="flex items-center gap-2"><Avatar name={ticket.requester_name} size="h-6 w-6" />{ticket.requester_name}</span>
                  <span className="mt-0.5 block text-xs text-muted">{ticket.dept_name}</span>
                </Meta>
                <Meta label="Category">{ticket.category_name}</Meta>
                <Meta label="Device">
                  {ticket.asset_tag ? (
                    <>{ticket.asset_tag}<span className="mt-0.5 block text-xs text-muted">{ticket.asset_model}</span></>
                  ) : <span className="text-muted">None attached</span>}
                </Meta>
                <Meta label="Opened">{formatWhen(ticket.created_at)}</Meta>
                <Meta label="Resolved">{ticket.resolved_at ? formatWhen(ticket.resolved_at) : <span className="text-muted">Not yet</span>}</Meta>
                <Meta label="Time target">{hoursLabel(ticket.sla_hours)} for {ticket.priority.toLowerCase()} {ticket.category_name?.toLowerCase()}</Meta>
              </dl>
            </section>

            <section className="panel p-6 sm:p-7">
              <h2 className="text-lg font-bold">Conversation</h2>
              <ol className="mt-5 space-y-4">
                {comments.map((entry) => {
                  const fromAgent = entry.author_type === 'Agent';
                  const mine = (agent && fromAgent && Number(entry.author_id) === Number(user.id)) || (!agent && !fromAgent && Number(entry.author_id) === Number(user.id));
                  return (
                    <li key={entry.comment_id} className={`flex gap-3 ${mine ? 'flex-row-reverse' : ''}`}>
                      <Avatar name={entry.author_name || '?'} tone={fromAgent ? 'ink' : 'pine'} />
                      <div className={`max-w-[85%] sm:max-w-[75%] ${mine ? 'text-right' : ''}`}>
                        <p className="text-xs text-muted">
                          <b className="font-semibold text-ink">{entry.author_name || 'Unknown'}</b>
                          {fromAgent ? ' · IT support' : ''} · {timeAgo(entry.created_at)}
                        </p>
                        <p className={`mt-1 inline-block whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-left text-sm leading-relaxed ${mine ? 'rounded-tr-md bg-pine-800 text-white' : fromAgent ? 'rounded-tl-md bg-pine-50 text-ink' : 'rounded-tl-md bg-mist text-ink'}`}>
                          {entry.comment_text}
                        </p>
                      </div>
                    </li>
                  );
                })}
                {!comments.length && <li className="text-sm text-muted">No replies yet. Add a note below to start the conversation.</li>}
              </ol>
              <div ref={endRef} />

              <form onSubmit={addComment} className="mt-6 rounded-2xl border border-line bg-white p-2 focus-within:border-pine-600 focus-within:ring-4 focus-within:ring-pine-600/10">
                <label htmlFor="comment" className="sr-only">Write a reply</label>
                <textarea
                  id="comment"
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  onKeyDown={(event) => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) addComment(event); }}
                  rows={3}
                  placeholder={agent ? 'Reply to the requester or leave a note…' : 'Add details or ask for an update…'}
                  className="block w-full resize-none bg-transparent px-2 py-1.5 text-sm outline-none"
                />
                <div className="flex items-center justify-between gap-2 px-2 pb-1">
                  <span className="text-xs text-muted">Ctrl + Enter to send</span>
                  <button type="submit" disabled={posting || !comment.trim()} className="btn-primary py-2">{posting ? 'Sending…' : 'Send reply'}</button>
                </div>
              </form>
            </section>
          </div>

          <aside className="space-y-6 lg:sticky lg:top-8">
            <section className={`panel overflow-hidden ${sla.tone === 'breach' ? 'ring-1 ring-breach/30' : ''}`}>
              <div className="flex items-center gap-5 p-6">
                <SlaRing elapsed={ticket.elapsed_hours} limit={ticket.sla_hours} size={88} stroke={8} done={done} />
                <div>
                  <p className="text-[13px] text-muted">SLA clock</p>
                  <p className={`mt-1 font-display text-lg font-bold leading-snug ${done && sla.tone !== 'breach' ? 'text-ink' : sla.text}`}>{slaLine}</p>
                  <p className="mt-1 text-xs text-muted">{hoursLabel(ticket.elapsed_hours)} used of {hoursLabel(ticket.sla_hours)}</p>
                </div>
              </div>
            </section>

            <section className="panel p-6">
              <h2 className="text-base font-bold">{agent ? 'Update ticket' : 'Who’s handling it'}</h2>
              {agent ? (
                <form onSubmit={saveTicket} className="mt-4 space-y-4">
                  <label className="label">
                    Status
                    <select value={status} onChange={(event) => setStatus(event.target.value)} className="field">
                      {STATUSES.map((item) => <option key={item}>{item}</option>)}
                    </select>
                  </label>
                  <label className="label">
                    Owner
                    <select value={agentId} onChange={(event) => setAgentId(event.target.value)} className="field">
                      <option value="">Unassigned</option>
                      {agents.map((person) => (
                        <option key={person.agent_id} value={person.agent_id}>
                          {person.agent_name} ({person.support_tier}, {person.active_load} open)
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className="text-xs leading-relaxed text-muted">
                    Resolving stops the SLA clock. Moving it back to Open, In Progress or Pending restarts it.
                  </p>
                  <button type="submit" disabled={saving || !dirty} className="btn-primary w-full">
                    {saving ? 'Saving…' : 'Save changes'}
                  </button>
                </form>
              ) : ticket.agent_name ? (
                <div className="mt-4 flex items-center gap-3">
                  <Avatar name={ticket.agent_name} size="h-10 w-10" tone="ink" />
                  <div>
                    <p className="flex items-center gap-2 font-semibold">{ticket.agent_name} <TierBadge tier={ticket.support_tier} /></p>
                    <p className="text-xs text-muted">Your IT contact for this ticket</p>
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-sm leading-relaxed text-muted">Not picked up yet. An agent will be assigned shortly, and you’ll see their replies in the conversation.</p>
              )}
            </section>
          </aside>
        </div>
      )}
      <Toast message={toast} onDone={clearToast} />
    </div>
  );
}

function Meta({ label, children }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 font-medium">{children}</dd>
    </div>
  );
}
