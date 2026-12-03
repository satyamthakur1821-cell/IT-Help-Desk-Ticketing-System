const express = require('express');
const { pool } = require('../db');
const { authenticate, requireAgent } = require('../middleware/auth');

const router = express.Router();

router.get('/stats', authenticate, requireAgent, async (req, res, next) => {
  try {
    const [kpiRows] = await pool.query(
      `SELECT
         COUNT(*) AS total_tickets,
         SUM(status NOT IN ('Resolved', 'Closed')) AS open_backlog,
         SUM(status IN ('Resolved', 'Closed')) AS resolved_count,
         SUM(agent_id IS NULL AND status NOT IN ('Resolved', 'Closed')) AS unassigned,
         SUM(priority = 'Critical') AS critical_count,
         ROUND(AVG(
           CASE
             WHEN resolved_at IS NOT NULL
             THEN TIMESTAMPDIFF(MINUTE, created_at, resolved_at) / 60.0
           END
         ), 2) AS avg_resolution_hours
       FROM tickets`
    );

    const [breachCountRows] = await pool.query(
      `SELECT COUNT(*) AS sla_breached
       FROM tickets t
       INNER JOIN sla_policies s ON s.category_id = t.category_id AND s.priority = t.priority
       WHERE TIMESTAMPDIFF(MINUTE, t.created_at, COALESCE(t.resolved_at, NOW())) / 60.0 > s.sla_hours`
    );

    const [statusRows] = await pool.query(
      `SELECT status, COUNT(*) AS count
       FROM tickets
       GROUP BY status
       ORDER BY FIELD(status, 'Open', 'In Progress', 'Pending', 'Resolved', 'Closed')`
    );

    const [priorityRows] = await pool.query(
      `SELECT priority, COUNT(*) AS count
       FROM tickets
       GROUP BY priority
       ORDER BY FIELD(priority, 'Low', 'Medium', 'High', 'Critical')`
    );

    const [breaches] = await pool.query(
      `SELECT
         t.ticket_id, t.title, t.priority, t.status, t.created_at, t.resolved_at,
         c.category_name, s.sla_hours,
         ROUND(TIMESTAMPDIFF(MINUTE, t.created_at, COALESCE(t.resolved_at, NOW())) / 60.0, 2) AS elapsed_hours,
         u.full_name AS requester_name,
         a.agent_name
       FROM tickets t
       INNER JOIN sla_policies s ON s.category_id = t.category_id AND s.priority = t.priority
       INNER JOIN categories c ON c.category_id = t.category_id
       INNER JOIN users u ON u.user_id = t.requester_id
       LEFT JOIN agents a ON a.agent_id = t.agent_id
       WHERE TIMESTAMPDIFF(MINUTE, t.created_at, COALESCE(t.resolved_at, NOW())) / 60.0 > s.sla_hours
       ORDER BY elapsed_hours DESC, t.ticket_id DESC`
    );

    const [departmentSummary] = await pool.query(
      `SELECT
         d.dept_id,
         d.dept_name,
         d.location,
         COUNT(t.ticket_id) AS ticket_count,
         SUM(CASE WHEN t.status NOT IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS open_count,
         SUM(CASE WHEN t.status IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS resolved_count
       FROM departments d
       LEFT JOIN users u ON u.dept_id = d.dept_id
       LEFT JOIN tickets t ON t.requester_id = u.user_id
       GROUP BY d.dept_id, d.dept_name, d.location
       ORDER BY ticket_count DESC, d.dept_name`
    );

    const [leaderboard] = await pool.query(
      `SELECT
         a.agent_id,
         a.agent_name,
         a.email,
         a.support_tier,
         a.specialization,
         COUNT(t.ticket_id) AS resolved_count,
         DENSE_RANK() OVER (ORDER BY COUNT(t.ticket_id) DESC) AS rank_pos,
         (SELECT COUNT(*) FROM tickets t3 WHERE t3.agent_id = a.agent_id) AS assigned_count,
         ROUND(AVG(TIMESTAMPDIFF(MINUTE, t.created_at, t.resolved_at) / 60.0), 1) AS avg_hours,
         (
           SELECT COUNT(*)
           FROM tickets t2
           WHERE t2.agent_id = a.agent_id AND t2.status NOT IN ('Resolved', 'Closed')
         ) AS active_load
       FROM agents a
       LEFT JOIN tickets t
         ON t.agent_id = a.agent_id AND t.status IN ('Resolved', 'Closed')
       GROUP BY a.agent_id, a.agent_name, a.email, a.support_tier, a.specialization
       ORDER BY rank_pos, a.agent_name`
    );

    const kpis = kpiRows[0] || {};
    return res.json({
      kpis: {
        total_tickets: Number(kpis.total_tickets) || 0,
        open_backlog: Number(kpis.open_backlog) || 0,
        resolved_count: Number(kpis.resolved_count) || 0,
        unassigned: Number(kpis.unassigned) || 0,
        critical_count: Number(kpis.critical_count) || 0,
        sla_breached: Number(breachCountRows[0]?.sla_breached) || 0,
        avg_resolution_hours: kpis.avg_resolution_hours == null ? null : Number(kpis.avg_resolution_hours),
      },
      status_breakdown: statusRows.map((row) => ({ status: row.status, count: Number(row.count) })),
      priority_breakdown: priorityRows.map((row) => ({ priority: row.priority, count: Number(row.count) })),
      sla_breaches: breaches,
      department_summary: departmentSummary.map((row) => ({
        ...row,
        ticket_count: Number(row.ticket_count) || 0,
        open_count: Number(row.open_count) || 0,
        resolved_count: Number(row.resolved_count) || 0,
      })),
      leaderboard: leaderboard.map((row) => ({
        ...row,
        resolved_count: Number(row.resolved_count) || 0,
        active_load: Number(row.active_load) || 0,
        assigned_count: Number(row.assigned_count) || 0,
        avg_hours: row.avg_hours == null ? null : Number(row.avg_hours),
        rank_pos: Number(row.rank_pos) || 0,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
