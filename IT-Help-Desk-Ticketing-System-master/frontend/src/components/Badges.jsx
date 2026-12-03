import { useEffect } from 'react';

const STATUS_STYLE = {
  Open: { dot: 'bg-sky-500', text: 'text-sky-900', bg: 'bg-sky-50 ring-sky-200' },
  'In Progress': { dot: 'bg-pine-600', text: 'text-pine-900', bg: 'bg-pine-50 ring-pine-100' },
  Pending: { dot: 'bg-violet-500', text: 'text-violet-900', bg: 'bg-violet-50 ring-violet-200' },
  Resolved: { dot: 'bg-emerald-500', text: 'text-emerald-900', bg: 'bg-emerald-50 ring-emerald-200' },
  Closed: { dot: 'bg-slate-400', text: 'text-slate-600', bg: 'bg-slate-100 ring-slate-200' },
};

export function StatusBadge({ status }) {
  const s = STATUS_STYLE[status] || STATUS_STYLE.Closed;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${s.bg} ${s.text}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {status}
    </span>
  );
}

const PRIORITY_LEVEL = { Low: 1, Medium: 2, High: 3, Critical: 4 };
const PRIORITY_COLOR = { Low: 'bg-slate-400', Medium: 'bg-sky-500', High: 'bg-amber', Critical: 'bg-breach' };

// Signal-strength bars: the number of filled bars is the priority level.
export function PriorityBadge({ priority }) {
  const level = PRIORITY_LEVEL[priority] || 1;
  const color = PRIORITY_COLOR[priority] || PRIORITY_COLOR.Low;
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-xs font-semibold text-ink" title={`${priority} priority`}>
      <span className="flex h-3.5 items-end gap-[2px]" aria-hidden="true">
        {[1, 2, 3, 4].map((bar) => (
          <span key={bar} className={`w-[3px] rounded-sm ${bar <= level ? color : 'bg-line'}`} style={{ height: `${bar * 25}%` }} />
        ))}
      </span>
      {priority}
    </span>
  );
}

export function TierBadge({ tier }) {
  const styles = {
    L1: 'bg-pine-50 text-pine-800 ring-pine-100',
    L2: 'bg-sky-50 text-sky-800 ring-sky-200',
    L3: 'bg-violet-50 text-violet-800 ring-violet-200',
  };
  return (
    <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 font-display text-[11px] font-bold ring-1 ring-inset ${styles[tier] || styles.L1}`}>
      {tier}
    </span>
  );
}

// How much of the SLA window a ticket has used: 0..1 normal, >1 breached.
export function slaState(elapsed, limit) {
  const used = Number(limit) > 0 ? Number(elapsed) / Number(limit) : 0;
  if (used > 1) return { used, tone: 'breach', stroke: 'var(--color-breach)', text: 'text-breach' };
  if (used >= 0.75) return { used, tone: 'warn', stroke: 'var(--color-amber)', text: 'text-amber-700' };
  return { used, tone: 'ok', stroke: 'var(--color-pine-600)', text: 'text-pine-700' };
}

// Up to 100% as a percentage; past due as a multiple so it fits the ring ("2.5×").
function ringLabel(used) {
  if (used <= 1) return `${Math.round(used * 100)}%`;
  return used < 10 ? `${used.toFixed(1)}×` : `${Math.round(used)}×`;
}

// The desk's signature mark: a ring that fills as the SLA clock runs.
export function SlaRing({ elapsed, limit, size = 36, stroke = 4, done = false, label = true }) {
  const state = slaState(elapsed, limit);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const shown = Math.min(state.used, 1);
  const color = done && state.tone !== 'breach' ? 'var(--color-muted)' : state.stroke;
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-line)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${c * shown} ${c}`}
        />
      </svg>
      {label && (
        <span className={`absolute font-display font-bold ${size >= 80 ? 'text-lg' : 'text-[10px]'} ${done && state.tone !== 'breach' ? 'text-muted' : state.text}`}>
          {ringLabel(state.used)}
        </span>
      )}
    </span>
  );
}

export function Avatar({ name, size = 'h-8 w-8', tone = 'pine' }) {
  const initials = (name || '?')
    .replace(/^Dr\.?\s+/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
  const tones = {
    pine: 'bg-pine-100 text-pine-900',
    ink: 'bg-ink text-white',
    light: 'bg-white/10 text-white',
  };
  return (
    <span className={`grid shrink-0 place-items-center rounded-full font-display text-xs font-bold ${size} ${tones[tone]}`} aria-hidden="true">
      {initials}
    </span>
  );
}

export function Alert({ children }) {
  if (!children) return null;
  return (
    <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-breach/20 bg-breach-soft px-4 py-3 text-sm text-red-900" role="alert">
      <svg viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0 text-breach" fill="currentColor" aria-hidden="true">
        <path d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm-.75 4.5h1.5v5h-1.5v-5Zm0 6.5h1.5v1.5h-1.5V13Z" />
      </svg>
      <span>{children}</span>
    </div>
  );
}

export function Toast({ message, onDone }) {
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(onDone, 2600);
    return () => clearTimeout(timer);
  }, [message, onDone]);
  if (!message) return null;
  return (
    <div className="pop fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-pine-950 px-4 py-2.5 text-sm font-medium text-white shadow-[var(--shadow-lift)]" role="status">
      <svg viewBox="0 0 20 20" className="h-4 w-4 text-pine-400" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
        <path d="m5 10.5 3 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {message}
    </div>
  );
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[28px] font-bold leading-tight text-ink sm:text-[32px]">{title}</h1>
        {subtitle && <p className="mt-1 text-[15px] text-muted">{subtitle}</p>}
      </div>
      {action && <div className="flex flex-wrap gap-2">{action}</div>}
    </div>
  );
}

export function Card({ title, subtitle, action, children, className = '' }) {
  return (
    <section className={`panel overflow-hidden ${className}`}>
      {title && (
        <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-5">
          <div>
            <h2 className="text-base font-bold">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function EmptyState({ title, children }) {
  return (
    <div className="px-6 py-14 text-center">
      <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-pine-50">
        <SlaRing elapsed={0} limit={1} size={26} stroke={3} label={false} />
      </span>
      <p className="font-display text-base font-bold">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-sm text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-lg bg-line/70 ${className}`} />;
}
