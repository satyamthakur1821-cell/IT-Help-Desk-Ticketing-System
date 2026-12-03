import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { Alert, Avatar, Card, PageHeader, Skeleton, TierBadge } from '../components/Badges';

export default function DirectoryPage({ embedded = false }) {
  const [users, setUsers] = useState([]);
  const [agents, setAgents] = useState(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api('/users'), api('/agents')])
      .then(([userData, agentData]) => {
        setUsers(userData.users || []);
        setAgents(agentData.agents || []);
      })
      .catch((err) => {
        setError(err.message);
        setAgents([]);
      });
  }, []);

  const maxLoad = Math.max(3, ...(agents || []).map((a) => a.active_load));
  const people = useMemo(() => {
    const term = search.trim().toLowerCase();
    return users.filter((u) => !term || [u.full_name, u.email, u.dept_name].join(' ').toLowerCase().includes(term));
  }, [users, search]);

  return (
    <div>
      {!embedded && <PageHeader title="Team" subtitle="Support agents and the employees they look after." />}
      <Alert>{error}</Alert>

      <h2 className="mb-3 text-lg font-bold">Support agents</h2>
      {!agents ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"><Skeleton className="h-36" /><Skeleton className="h-36" /><Skeleton className="h-36" /></div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {agents.map((agent) => (
            <article key={agent.agent_id} className="panel p-5">
              <div className="flex items-center gap-3">
                <Avatar name={agent.agent_name} size="h-11 w-11" tone="ink" />
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-semibold">{agent.agent_name} <TierBadge tier={agent.support_tier} /></p>
                  <p className="truncate text-xs text-muted">{agent.specialization || 'General support'}</p>
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between text-xs">
                <span className="text-muted">Working on</span>
                <span><b className="font-display text-sm">{agent.active_load}</b> open ticket{agent.active_load === 1 ? '' : 's'}</span>
              </div>
              <div className="mt-1.5 flex gap-1" aria-hidden="true">
                {Array.from({ length: maxLoad }, (_, i) => (
                  <span key={i} className={`h-1.5 flex-1 rounded-full ${i < agent.active_load ? (agent.active_load >= 3 ? 'bg-amber' : 'bg-pine-600') : 'bg-mist'}`} />
                ))}
              </div>
              <a href={`mailto:${agent.email}`} className="mt-4 block truncate text-xs font-medium text-pine-700 hover:underline">{agent.email}</a>
            </article>
          ))}
        </div>
      )}

      <Card
        className="mt-8"
        title="Employees"
        subtitle={`${users.length} people who can raise tickets.`}
        action={<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search people" className="field mt-0 w-48" aria-label="Search employees" />}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="border-y border-line bg-mist/60">
              <tr><th className="th">Name</th><th className="th">Department</th><th className="th">Location</th></tr>
            </thead>
            <tbody>
              {people.map((person) => (
                <tr key={person.user_id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={person.full_name} />
                      <div><p className="font-semibold">{person.full_name}</p><p className="text-xs text-muted">{person.email}</p></div>
                    </div>
                  </td>
                  <td className="px-4 py-3">{person.dept_name}</td>
                  <td className="px-4 py-3 text-muted">{person.location}</td>
                </tr>
              ))}
              {!people.length && <tr><td colSpan={3} className="px-4 py-8 text-center text-muted">No one matches “{search}”.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
