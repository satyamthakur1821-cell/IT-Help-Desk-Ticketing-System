import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Alert, Avatar, EmptyState, PageHeader, Skeleton } from '../components/Badges';

const TYPE_ICON = {
  Laptop: <path d="M5 6h14v9H5zM3 18h18" />,
  Desktop: <><rect x="3" y="4" width="18" height="12" rx="1.5" /><path d="M8 20h8M12 16v4" /></>,
  Printer: <><path d="M7 9V4h10v5" /><rect x="3" y="9" width="18" height="8" rx="1.5" /><path d="M7 14h10v6H7z" /></>,
  Monitor: <><rect x="3" y="4" width="18" height="12" rx="1.5" /><path d="M12 16v4M9 20h6" /></>,
};

export default function AssetsPage() {
  const { user } = useAuth();
  const agent = user?.role === 'agent';
  const [assets, setAssets] = useState(null);
  const [type, setType] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api('/assets')
      .then((data) => setAssets(data.assets || []))
      .catch((err) => {
        setError(err.message);
        setAssets([]);
      });
  }, []);

  const types = useMemo(() => [...new Set((assets || []).map((a) => a.asset_type))], [assets]);
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (assets || []).filter((a) => {
      if (type && a.asset_type !== type) return false;
      if (term && ![a.asset_tag, a.model, a.assigned_user_name, a.dept_name].filter(Boolean).join(' ').toLowerCase().includes(term)) return false;
      return true;
    });
  }, [assets, type, search]);
  const maxIncidents = Math.max(1, ...(assets || []).map((a) => a.incident_count));

  return (
    <div>
      <PageHeader
        title={agent ? 'Assets' : 'My devices'}
        subtitle={agent ? 'Company hardware, who has it, and how often it breaks.' : 'Hardware assigned to you. Attach one when you report a problem.'}
      />
      <Alert>{error}</Alert>

      {agent && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search tag, model or person" className="field mt-0 max-w-xs" aria-label="Search assets" />
          <div className="flex gap-1 rounded-xl bg-white p-1 ring-1 ring-line">
            {['', ...types].map((t) => (
              <button key={t || 'all'} type="button" onClick={() => setType(t)} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${type === t ? 'bg-pine-900 text-white' : 'text-muted hover:text-ink'}`}>
                {t || 'All'}
              </button>
            ))}
          </div>
        </div>
      )}

      {!assets ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((n) => <Skeleton key={n} className="h-40" />)}</div>
      ) : visible.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((asset) => (
            <article key={asset.asset_id} className="panel flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-pine-50 text-pine-800">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    {TYPE_ICON[asset.asset_type] || TYPE_ICON.Desktop}
                  </svg>
                </span>
                <span className="rounded-md bg-mist px-2 py-1 font-display text-xs font-bold tracking-wide">{asset.asset_tag}</span>
              </div>
              <h2 className="mt-4 text-base font-bold">{asset.model}</h2>
              <p className="text-sm text-muted">{asset.asset_type}</p>

              <div className="mt-4 flex items-center gap-2 text-sm">
                {asset.assigned_user_name ? (
                  <>
                    <Avatar name={asset.assigned_user_name} size="h-6 w-6" />
                    <span className="font-medium">{asset.assigned_user_name}</span>
                    {asset.dept_name && <span className="text-muted">{asset.dept_name}</span>}
                  </>
                ) : (
                  <span className="rounded-md bg-amber-soft px-2 py-0.5 text-xs font-semibold text-amber-800">Spare, not assigned</span>
                )}
              </div>

              <div className="mt-auto pt-5">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-muted">Tickets raised</span>
                  <span className="font-display text-sm font-bold">{asset.incident_count}</span>
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-mist">
                  <div className={`h-full rounded-full ${asset.incident_count >= 2 ? 'bg-amber' : 'bg-pine-600'}`} style={{ width: `${(asset.incident_count / maxIncidents) * 100}%` }} />
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="panel">
          <EmptyState title={assets.length ? 'No devices match' : 'No devices assigned to you'}>
            {assets.length ? 'Try a different search or type.' : (
              <>Ask IT if you think something is missing. <Link to="/tickets/new" className="font-semibold text-pine-700">Report a problem</Link></>
            )}
          </EmptyState>
        </div>
      )}
    </div>
  );
}
