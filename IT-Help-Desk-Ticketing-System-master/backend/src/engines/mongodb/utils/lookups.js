// Joins for MongoDB: collections reference each other by numeric id, so we
// batch-load the related documents with one `$in` query per collection and
// stitch them together. Output keeps the same flat shape the frontend expects.
const {
  User, Department, Agent, Category, Asset, SlaPolicy,
} = require('../models');

function uniq(values) {
  return [...new Set(values.filter((value) => value !== null && value !== undefined))];
}

function byKey(rows, key) {
  return new Map(rows.map((row) => [row[key], row]));
}

function slaKey(categoryId, priority) {
  return `${categoryId}|${priority}`;
}

async function loadSlaMap() {
  const policies = await SlaPolicy.find({}, { _id: 0 }).lean();
  return new Map(policies.map((p) => [slaKey(p.category_id, p.priority), p.sla_hours]));
}

function elapsedHours(ticket, now = Date.now()) {
  const end = ticket.resolved_at ? new Date(ticket.resolved_at).getTime() : now;
  const minutes = Math.floor((end - new Date(ticket.created_at).getTime()) / 60000);
  return Math.round((minutes / 60) * 100) / 100;
}

async function enrichTickets(tickets) {
  if (!tickets.length) return [];

  const users = await User.find({ user_id: { $in: uniq(tickets.map((t) => t.requester_id)) } }, { _id: 0 }).lean();
  const [departments, agents, categories, assets, slaMap] = await Promise.all([
    Department.find({ dept_id: { $in: uniq(users.map((u) => u.dept_id)) } }, { _id: 0 }).lean(),
    Agent.find({ agent_id: { $in: uniq(tickets.map((t) => t.agent_id)) } }, { _id: 0 }).lean(),
    Category.find({ category_id: { $in: uniq(tickets.map((t) => t.category_id)) } }, { _id: 0 }).lean(),
    Asset.find({ asset_id: { $in: uniq(tickets.map((t) => t.asset_id)) } }, { _id: 0 }).lean(),
    loadSlaMap(),
  ]);

  const userMap = byKey(users, 'user_id');
  const deptMap = byKey(departments, 'dept_id');
  const agentMap = byKey(agents, 'agent_id');
  const categoryMap = byKey(categories, 'category_id');
  const assetMap = byKey(assets, 'asset_id');
  const now = Date.now();

  return tickets
    .filter((t) => userMap.has(t.requester_id))
    .map((t) => {
      const requester = userMap.get(t.requester_id);
      const dept = deptMap.get(requester.dept_id);
      const agent = agentMap.get(t.agent_id);
      const category = categoryMap.get(t.category_id);
      const asset = assetMap.get(t.asset_id);
      const slaHours = slaMap.has(slaKey(t.category_id, t.priority)) ? slaMap.get(slaKey(t.category_id, t.priority)) : null;
      const elapsed = elapsedHours(t, now);
      return {
        ticket_id: t.ticket_id,
        title: t.title,
        description: t.description,
        priority: t.priority,
        status: t.status,
        created_at: t.created_at,
        resolved_at: t.resolved_at,
        requester_id: t.requester_id,
        agent_id: t.agent_id ?? null,
        category_id: t.category_id ?? null,
        asset_id: t.asset_id ?? null,
        requester_name: requester.full_name,
        requester_email: requester.email,
        dept_name: dept?.dept_name ?? null,
        agent_name: agent?.agent_name ?? null,
        support_tier: agent?.support_tier ?? null,
        category_name: category?.category_name ?? null,
        asset_tag: asset?.asset_tag ?? null,
        asset_type: asset?.asset_type ?? null,
        asset_model: asset?.model ?? null,
        sla_hours: slaHours,
        elapsed_hours: elapsed,
        sla_breached: slaHours != null && elapsed > slaHours ? 1 : 0,
      };
    });
}

async function enrichComments(comments) {
  const userIds = uniq(comments.filter((c) => c.author_type === 'User').map((c) => c.author_id));
  const agentIds = uniq(comments.filter((c) => c.author_type === 'Agent').map((c) => c.author_id));
  const [users, agents] = await Promise.all([
    User.find({ user_id: { $in: userIds } }, { _id: 0, user_id: 1, full_name: 1 }).lean(),
    Agent.find({ agent_id: { $in: agentIds } }, { _id: 0, agent_id: 1, agent_name: 1 }).lean(),
  ]);
  const userMap = byKey(users, 'user_id');
  const agentMap = byKey(agents, 'agent_id');
  return comments.map((c) => ({
    comment_id: c.comment_id,
    ticket_id: c.ticket_id,
    author_type: c.author_type,
    author_id: c.author_id,
    comment_text: c.comment_text,
    created_at: c.created_at,
    author_name: c.author_type === 'User'
      ? userMap.get(c.author_id)?.full_name ?? null
      : agentMap.get(c.author_id)?.agent_name ?? 'Administrator',
  }));
}

module.exports = {
  uniq, byKey, slaKey, loadSlaMap, elapsedHours, enrichTickets, enrichComments,
};
