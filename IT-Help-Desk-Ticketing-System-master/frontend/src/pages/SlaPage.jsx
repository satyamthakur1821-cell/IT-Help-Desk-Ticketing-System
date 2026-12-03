import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { Alert, Card, PageHeader, PriorityBadge, Toast } from '../components/Badges';

const PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];

export default function SlaPage({ embedded = false }) {
  const [policies, setPolicies] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [savingKey, setSavingKey] = useState('');

  useEffect(() => {
    api('/sla-policies')
      .then((data) => {
        setPolicies(data.policies || []);
        const next = {};
        (data.policies || []).forEach((policy) => { next[keyOf(policy)] = String(policy.sla_hours); });
        setDrafts(next);
      })
      .catch((err) => setError(err.message));
  }, []);

  const rows = useMemo(() => {
    const map = new Map();
    policies.forEach((p) => {
      if (!map.has(p.category_id)) map.set(p.category_id, { category_id: p.category_id, category_name: p.category_name, cells: {} });
      map.get(p.category_id).cells[p.priority] = p;
    });
    return [...map.values()];
  }, [policies]);

  async function save(policy) {
    const key = keyOf(policy);
    if (Number(drafts[key]) === Number(policy.sla_hours)) return;
    setSavingKey(key);
    setError('');
    try {
      const data = await api('/sla-policies', {
        method: 'PATCH',
        body: { category_id: policy.category_id, priority: policy.priority, sla_hours: Number(drafts[key]) },
      });
      setPolicies((current) => current.map((row) => (keyOf(row) === key ? data.policy : row)));
      setDrafts((current) => ({ ...current, [key]: String(data.policy.sla_hours) }));
      setToast(`${policy.category_name}, ${policy.priority}: ${data.policy.sla_hours}h saved`);
    } catch (err) {
      setError(err.message);
      setDrafts((current) => ({ ...current, [key]: String(policy.sla_hours) }));
    } finally {
      setSavingKey('');
    }
  }

  const clearToast = useCallback(() => setToast(''), []);

  return (
    <div>
      {!embedded && <PageHeader title="SLA policies" subtitle="How many hours each kind of ticket has before it’s overdue." />}
      <Alert>{error}</Alert>
      <Card title="Time targets" subtitle="Hours to resolve, by problem type and priority. Edit a number and press Enter or click away to save.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-y border-line bg-mist/60">
              <tr>
                <th className="th">Problem type</th>
                {PRIORITIES.map((p) => <th key={p} className="th"><PriorityBadge priority={p} /></th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.category_id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3 font-semibold">{row.category_name}</td>
                  {PRIORITIES.map((priority) => {
                    const policy = row.cells[priority];
                    if (!policy) return <td key={priority} className="px-4 py-3 text-muted">—</td>;
                    const key = keyOf(policy);
                    const changed = Number(drafts[key]) !== Number(policy.sla_hours);
                    return (
                      <td key={priority} className="px-4 py-2.5">
                        <form onSubmit={(event) => { event.preventDefault(); save(policy); }} className="relative w-28">
                          <input
                            type="number"
                            min="0.5"
                            max="8760"
                            step="0.5"
                            required
                            value={drafts[key] ?? ''}
                            onChange={(event) => setDrafts({ ...drafts, [key]: event.target.value })}
                            onBlur={() => drafts[key] && save(policy)}
                            aria-label={`${row.category_name} ${priority} hours`}
                            className={`field mt-0 py-2 pr-8 font-display font-bold ${changed ? 'border-amber bg-amber-soft' : ''} ${savingKey === key ? 'opacity-60' : ''}`}
                          />
                          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">h</span>
                        </form>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Toast message={toast} onDone={clearToast} />
    </div>
  );
}

function keyOf(policy) {
  return `${policy.category_id}-${policy.priority}`;
}
