const express = require('express');
const {
  Ticket, Agent, Department, User, PRIORITIES, STATUSES,
} = require('../models');
const { authenticate, requireAgent } = require('../middleware/auth');
const { enrichTickets } = require('../utils/lookups');

const router = express.Router();
const DONE = new Set(['Resolved', 'Closed']);

function round(value, places) {
  const f = 10 ** places;
  return Math.round(value * f) / f;
}

router.get('/stats', authenticate, requireAgent, async (req, res, next) => {
  try {
    const [docs, agents, departments, users] = await Promise.all([
      Ticket.find({}).lean(),
      Agent.find({}, { _id: 0 }).lean(),
      Department.find({}, { _id: 0 }).lean(),
      User.find({}, { _id: 0, user_id: 1, dept_id: 1 }).lean(),
    ]);
    const tickets = await enrichTickets(docs);

    // KPIs
    const resolvedDurations = docs
      .filter((t) => t.resolved_at)
      .map((t) => Math.floor((new Date(t.resolved_at) - new Date(t.created_at)) / 60000) / 60);
    const kpis = {
      total_tickets: docs.length,
      open_backlog: docs.filter((t) => !DONE.has(t.status)).length,
      resolved_count: docs.filter((t) => DONE.has(t.status)).length,
      unassigned: docs.filter((t) => t.agent_id == null && !DONE.has(t.status)).length,
      critical_count: docs.filter((t) => t.priority === 'Critical').length,
      sla_breached: tickets.filter((t) => t.sla_breached).length,
      avg_resolution_hours: resolvedDurations.length
        ? round(resolvedDurations.reduce((a, b) => a + b, 0) / resolvedDurations.length, 2)
        : null,
    };

    const statusBreakdown = STATUSES
      .map((status) => ({ status, count: docs.filter((t) => t.status === status).length }))
      .filter((row) => row.count > 0);
    const priorityBreakdown = PRIORITIES
      .map((priority) => ({ priority, count: docs.filter((t) => t.priority === priority).length }))
      .filter((row) => row.count > 0);

    const slaBreaches = tickets
      .filter((t) => t.sla_breached)
      .sort((a, b) => b.elapsed_hours - a.elapsed_hours || b.ticket_id - a.ticket_id)
      .map((t) => ({
        ticket_id: t.ticket_id,
        title: t.title,
        priority: t.priority,
        status: t.status,
        created_at: t.created_at,
        resolved_at: t.resolved_at,
        category_name: t.category_name,
        sla_hours: t.sla_hours,
        elapsed_hours: t.elapsed_hours,
        requester_name: t.requester_name,
        agent_name: t.agent_name,
      }));

    const deptOfUser = new Map(users.map((u) => [u.user_id, u.dept_id]));
    const departmentSummary = departments
      .map((d) => {
        const mine = docs.filter((t) => deptOfUser.get(t.requester_id) === d.dept_id);
        return {
          dept_id: d.dept_id,
          dept_name: d.dept_name,
          location: d.location,
          ticket_count: mine.length,
          open_count: mine.filter((t) => !DONE.has(t.status)).length,
          resolved_count: mine.filter((t) => DONE.has(t.status)).length,
        };
      })
      .sort((a, b) => b.ticket_count - a.ticket_count || a.dept_name.localeCompare(b.dept_name));

    const rows = agents.map((a) => {
      const assigned = docs.filter((t) => t.agent_id === a.agent_id);
      const resolved = assigned.filter((t) => DONE.has(t.status));
      const hours = resolved
        .filter((t) => t.resolved_at)
        .map((t) => Math.floor((new Date(t.resolved_at) - new Date(t.created_at)) / 60000) / 60);
      return {
        agent_id: a.agent_id,
        agent_name: a.agent_name,
        email: a.email,
        support_tier: a.support_tier,
        specialization: a.specialization,
        resolved_count: resolved.length,
        assigned_count: assigned.length,
        avg_hours: hours.length ? round(hours.reduce((x, y) => x + y, 0) / hours.length, 1) : null,
        active_load: assigned.filter((t) => !DONE.has(t.status)).length,
      };
    });
    // Dense rank by resolved count, like SQL DENSE_RANK().
    const distinct = [...new Set(rows.map((r) => r.resolved_count))].sort((a, b) => b - a);
    const leaderboard = rows
      .map((r) => ({ ...r, rank_pos: distinct.indexOf(r.resolved_count) + 1 }))
      .sort((a, b) => a.rank_pos - b.rank_pos || a.agent_name.localeCompare(b.agent_name));

    return res.json({
      kpis,
      status_breakdown: statusBreakdown,
      priority_breakdown: priorityBreakdown,
      sla_breaches: slaBreaches,
      department_summary: departmentSummary,
      leaderboard,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
