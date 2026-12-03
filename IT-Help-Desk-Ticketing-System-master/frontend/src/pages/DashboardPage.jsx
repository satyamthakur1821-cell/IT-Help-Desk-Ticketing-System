import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  Alert, Avatar, Card, EmptyState, PageHeader, PriorityBadge, Skeleton, SlaRing, StatusBadge, TierBadge,
} from '../components/Badges';
import { Icon } from '../components/Layout';
import { greeting, hoursLabel, ticketNo } from '../utils/format';
import TicketsPage from './TicketsPage';

const STATUS_COLORS = {
  Open: '#0ea5e9',
  'In Progress': '#168272',
  Pending: '#8b5cf6',
  Resolved: '#10b981',
  Closed: '#94a3b8',
};
const DOT_SIZE = { Low: 10, Medium: 12, High: 15, Critical: 18 };
const LANE_MAX = 1.6; // the lane shows up to 160% of SLA; anything later sits at the right edge

export default function DashboardPage() {
  const { user } = useAuth();
  if (user?.role === 'agent') return <ExecutiveDashboard />;
  return <TicketsPage />;
}

function ExecutiveDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(() => {
    setError('');
    setRefreshing(true);
    Promise.all([api('/dashboard/stats'), api('/tickets')])
      .then(([statData, ticketData]) => {
        setStats(statData);
        setTickets(ticketData.tickets || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setRefreshing(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const open = useMemo(() => tickets.filter((t) => !['Resolved', 'Closed'].includes(t.status)), [tickets]);
  const firstName = (user?.name || '').replace(/^Dr\.?\s+/i, '').split(' ')[0];

  return (
    <div>
      <PageHeader
        title={`${greeting()}, ${user?.is_admin ? 'Admin' : firstName}`}
        subtitle={stats
          ? `${stats.kpis.open_backlog} tickets are open and ${stats.kpis.sla_breached} have run past their SLA.`
          : 'Pulling the latest queue…'}
        action={(
          <>
            <button type="button" onClick={load} disabled={refreshing} className="btn-quiet">
              <svg viewBox="0 0 24 24" className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4" />
              </svg>
              Refresh
            </button>
            <Link to="/tickets/new" className="btn-primary"><Icon name="plus" className="h-4 w-4" /> New ticket</Link>
          </>
        )}
      />
      <Alert>{error}</Alert>

      {!stats ? (
        <div className="space-y-6">
          <Skeleton className="h-56" />
          <Skeleton className="h-28" />
          <div className="grid gap-6 xl:grid-cols-2"><Skeleton className="h-72" /><Skeleton className="h-72" /></div>
        </div>
      ) : (
        <div className="space-y-6">
          <PressureLane tickets={open} />
          <KpiStrip kpis={stats.kpis} />

          <div className="grid gap-6 xl:grid-cols-[1fr_1.35fr]">
            <StatusMix rows={stats.status_breakdown} total={stats.kpis.total_tickets} />
            <DepartmentLoad rows={stats.department_summary} />
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
            <Leaderboard rows={stats.leaderboard} />
            <Breaches rows={stats.sla_breaches} />
          </div>
        </div>
      )}
    </div>
  );
}

// Hero: every open ticket placed by how much of its SLA it has used.
function PressureLane({ tickets }) {
  const navigate = useNavigate();
  const [hover, setHover] = useState(null);

  const dots = useMemo(() => {
    const placed = tickets
      .filter((t) => Number(t.sla_hours) > 0)
      .map((t) => {
        const used = Number(t.elapsed_hours) / Number(t.sla_hours);
        return { ...t, used, x: (Math.min(used, LANE_MAX) / LANE_MAX) * 100 };
      })
      .sort((a, b) => a.x - b.x);
    const rowEnds = [];
    placed.forEach((dot) => {
      let row = rowEnds.findIndex((end) => dot.x - end > 3.2);
      if (row === -1) {
        row = rowEnds.length;
        rowEnds.push(dot.x);
      } else {
        rowEnds[row] = dot.x;
      }
      dot.row = row;
    });
    return placed;
  }, [tickets]);

  const rows = Math.max(3, ...dots.map((d) => d.row + 1));
  const height = rows * 26 + 24;
  const mark = (pct) => `${(pct / LANE_MAX) * 100}%`;
  const counts = {
    ok: dots.filter((d) => d.used < 0.75).length,
    warn: dots.filter((d) => d.used >= 0.75 && d.used <= 1).length,
    breach: dots.filter((d) => d.used > 1).length,
  };

  return (
    <section className="panel relative overflow-hidden p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold">SLA pressure</h2>
          <p className="mt-0.5 text-[13px] text-muted">Each dot is an open ticket, placed by how much of its time target it has used. Bigger dots are higher priority.</p>
        </div>
        <dl className="flex gap-5 text-sm">
          <div><dt className="text-xs text-muted">On track</dt><dd className="font-display text-xl font-bold text-pine-700">{counts.ok}</dd></div>
          <div><dt className="text-xs text-muted">Due soon</dt><dd className="font-display text-xl font-bold text-amber-600">{counts.warn}</dd></div>
          <div><dt className="text-xs text-muted">Past SLA</dt><dd className="font-display text-xl font-bold text-breach">{counts.breach}</dd></div>
        </dl>
      </div>

      <div className="mt-6 overflow-x-auto pb-1">
        <div className="relative min-w-[640px]" style={{ height }}>
          <div className="absolute inset-y-0 left-0 rounded-l-xl bg-pine-50" style={{ width: mark(0.75) }} />
          <div className="absolute inset-y-0 bg-amber-soft" style={{ left: mark(0.75), width: `calc(${mark(1)} - ${mark(0.75)})` }} />
          <div className="absolute inset-y-0 right-0 rounded-r-xl bg-breach-soft" style={{ left: mark(1) }} />
          <div className="absolute inset-y-0 w-px bg-breach/50" style={{ left: mark(1) }} />

          {dots.map((dot, index) => {
            const size = DOT_SIZE[dot.priority] || 12;
            const color = dot.used > 1 ? 'var(--color-breach)' : dot.used >= 0.75 ? 'var(--color-amber)' : 'var(--color-pine-600)';
            return (
              <button
                key={dot.ticket_id}
                type="button"
                onClick={() => navigate(`/tickets/${dot.ticket_id}`)}
                onMouseEnter={() => setHover(dot)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(dot)}
                onBlur={() => setHover(null)}
                className="settle absolute -translate-x-1/2 -translate-y-1/2 rounded-full ring-[3px] ring-white transition-transform hover:scale-125 focus-visible:scale-125"
                style={{
                  left: `clamp(12px, ${dot.x}%, calc(100% - 12px))`,
                  top: 24 + dot.row * 26,
                  width: size,
                  height: size,
                  background: color,
                  animationDelay: `${index * 35}ms`,
                }}
                aria-label={`${ticketNo(dot.ticket_id)} ${dot.title}, ${Math.round(dot.used * 100)}% of SLA used`}
              />
            );
          })}

          {hover && (
            <div
              className="pop pointer-events-none absolute z-10 w-64 -translate-x-1/2 rounded-xl bg-pine-950 p-3 text-white shadow-[var(--shadow-lift)]"
              style={{ left: `clamp(130px, ${hover.x}%, calc(100% - 130px))`, top: 24 + hover.row * 26 + 16 }}
            >
              <p className="text-xs text-white/50">{ticketNo(hover.ticket_id)} · {hover.priority}</p>
              <p className="mt-0.5 text-sm font-semibold leading-snug">{hover.title}</p>
              <p className="mt-1.5 text-xs text-white/70">
                {hoursLabel(hover.elapsed_hours)} of {hoursLabel(hover.sla_hours)} used · {hover.agent_name || 'Unassigned'}
              </p>
            </div>
          )}
          {!dots.length && (
            <p className="absolute inset-0 grid place-items-center text-sm text-muted">No open tickets. The queue is clear.</p>
          )}
        </div>
        <div className="relative mt-2 h-4 min-w-[640px] text-[11px] font-semibold text-muted">
          {[0, 0.5, 0.75, 1, 1.5].map((pct) => (
            <span key={pct} className={`absolute ${pct === 0 ? '' : '-translate-x-1/2'} ${pct === 1 ? 'text-breach' : ''}`} style={{ left: mark(pct) }}>
              {pct === 1 ? 'Due' : `${pct * 100}%`}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

function KpiStrip({ kpis }) {
  const items = [
    ['Open backlog', kpis.open_backlog, `${kpis.total_tickets} tickets in total`],
    ['Past SLA', kpis.sla_breached, 'Open or closed late', kpis.sla_breached ? 'text-breach' : ''],
    ['Unassigned', kpis.unassigned, 'Open with no owner', kpis.unassigned ? 'text-amber-600' : ''],
    ['Critical', kpis.critical_count, 'Highest priority'],
    ['Average fix time', kpis.avg_resolution_hours == null ? '—' : hoursLabel(kpis.avg_resolution_hours), `${kpis.resolved_count} resolved`],
  ];
  return (
    <section className="panel grid grid-cols-2 divide-line sm:grid-cols-3 lg:grid-cols-5 lg:divide-x">
      {items.map(([label, value, hint, tone = '']) => (
        <div key={label} className="px-5 py-4">
          <p className="text-[13px] font-medium text-muted">{label}</p>
          <p className={`mt-1 font-display text-[30px] font-bold leading-none tracking-tight ${tone}`}>{value}</p>
          <p className="mt-2 text-xs text-muted">{hint}</p>
        </div>
      ))}
    </section>
  );
}

function StatusMix({ rows, total }) {
  return (
    <Card title="Where tickets stand" subtitle="Every ticket by its current status.">
      <div className="flex flex-col items-center gap-6 px-5 pb-6 sm:flex-row">
        <div className="relative h-44 w-44 shrink-0">
          <ResponsiveContainer>
            <PieChart>
              <Pie data={rows} dataKey="count" nameKey="status" innerRadius="70%" outerRadius="100%" paddingAngle={2} stroke="none" isAnimationActive={false}>
                {rows.map((row) => <Cell key={row.status} fill={STATUS_COLORS[row.status]} />)}
              </Pie>
              <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid var(--color-line)', fontSize: 13 }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <div>
              <p className="font-display text-3xl font-bold leading-none">{total}</p>
              <p className="mt-1 text-xs text-muted">tickets</p>
            </div>
          </div>
        </div>
        <ul className="w-full space-y-2.5">
          {rows.map((row) => (
            <li key={row.status} className="flex items-center gap-3 text-sm">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: STATUS_COLORS[row.status] }} />
              <span className="flex-1">{row.status}</span>
              <span className="font-display font-bold">{row.count}</span>
              <span className="w-10 text-right text-xs text-muted">{total ? Math.round((row.count / total) * 100) : 0}%</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

function DepartmentLoad({ rows }) {
  const max = Math.max(1, ...rows.map((d) => d.ticket_count));
  return (
    <Card title="Load by department" subtitle="Dark segment is still open, light segment is resolved.">
      <ul className="space-y-4 px-5 pb-6">
        {rows.map((dept) => (
          <li key={dept.dept_id}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-semibold">{dept.dept_name} <span className="font-normal text-muted">{dept.location}</span></span>
              <span className="shrink-0 text-muted"><b className="font-display text-ink">{dept.open_count}</b> open of {dept.ticket_count}</span>
            </div>
            <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-mist">
              <div className="h-full bg-pine-800" style={{ width: `${(dept.open_count / max) * 100}%` }} />
              <div className="h-full bg-pine-400/50" style={{ width: `${(dept.resolved_count / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Leaderboard({ rows }) {
  return (
    <Card title="Agent performance" subtitle="Ranked by tickets resolved.">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="border-y border-line bg-mist/60">
            <tr>
              <th className="th w-12">Rank</th>
              <th className="th">Agent</th>
              <th className="th text-right">Open now</th>
              <th className="th text-right">Resolved</th>
              <th className="th text-right">Avg fix time</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((agent) => (
              <tr key={agent.agent_id} className="border-b border-line last:border-0">
                <td className="px-4 py-3">
                  <span className={`grid h-7 w-7 place-items-center rounded-full font-display text-xs font-bold ${agent.rank_pos === 1 ? 'bg-pine-900 text-white' : 'bg-mist text-ink'}`}>{agent.rank_pos}</span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={agent.agent_name} />
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 font-semibold">{agent.agent_name} <TierBadge tier={agent.support_tier} /></p>
                      <p className="truncate text-xs text-muted">{agent.specialization}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-right font-display font-semibold">{agent.active_load}</td>
                <td className="px-4 py-3 text-right">
                  <span className="font-display font-bold">{agent.resolved_count}</span>
                  <span className="text-muted"> / {agent.assigned_count}</span>
                </td>
                <td className="px-4 py-3 text-right text-muted">{agent.avg_hours == null ? '—' : hoursLabel(agent.avg_hours)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function Breaches({ rows }) {
  return (
    <Card
      title="Past SLA"
      subtitle="Longest overdue first."
      action={<Link to="/tickets?sla=breached" className="text-sm font-semibold text-pine-700 hover:underline">See all</Link>}
    >
      {rows.length ? (
        <ul className="divide-y divide-line border-t border-line">
          {rows.slice(0, 6).map((row) => (
            <li key={row.ticket_id}>
              <Link to={`/tickets/${row.ticket_id}`} className="flex items-center gap-4 px-5 py-3 transition hover:bg-mist/60">
                <SlaRing elapsed={row.elapsed_hours} limit={row.sla_hours} done={['Resolved', 'Closed'].includes(row.status)} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{row.title}</p>
                  <p className="mt-0.5 flex items-center gap-3 text-xs text-muted">
                    <span>{ticketNo(row.ticket_id)}</span>
                    <PriorityBadge priority={row.priority} />
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <StatusBadge status={row.status} />
                  <p className="mt-1 text-xs font-semibold text-breach">+{hoursLabel(row.elapsed_hours - row.sla_hours)} late</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="Nothing overdue">Every ticket is inside its time target.</EmptyState>
      )}
    </Card>
  );
}
