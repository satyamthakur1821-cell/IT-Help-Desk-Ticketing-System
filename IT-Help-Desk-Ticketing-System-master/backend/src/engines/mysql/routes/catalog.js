const express = require('express');
const { pool } = require('../db');
const { authenticate, requireAgent } = require('../middleware/auth');
const { PRIORITIES, positiveInt } = require('../../../utils/validate');

const router = express.Router();

router.get('/departments', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT dept_id, dept_name, location FROM departments ORDER BY dept_name'
    );
    return res.json({ departments: rows });
  } catch (err) {
    return next(err);
  }
});

router.get('/categories', authenticate, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT category_id, category_name, description FROM categories ORDER BY category_name'
    );
    return res.json({ categories: rows });
  } catch (err) {
    return next(err);
  }
});

router.get('/agents', authenticate, requireAgent, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT a.agent_id, a.agent_name, a.email, a.support_tier, a.specialization,
              (
                SELECT COUNT(*)
                FROM tickets t
                WHERE t.agent_id = a.agent_id AND t.status IN ('Open', 'In Progress')
              ) AS active_load
       FROM agents a
       ORDER BY a.support_tier, a.agent_name`
    );
    return res.json({ agents: rows });
  } catch (err) {
    return next(err);
  }
});

router.get('/users', authenticate, requireAgent, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT u.user_id, u.full_name, u.email, u.dept_id, d.dept_name, d.location
       FROM users u
       INNER JOIN departments d ON d.dept_id = u.dept_id
       ORDER BY u.full_name`
    );
    return res.json({ users: rows });
  } catch (err) {
    return next(err);
  }
});

router.get('/sla-policies', authenticate, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT s.category_id, c.category_name, s.priority, s.sla_hours
       FROM sla_policies s
       INNER JOIN categories c ON c.category_id = s.category_id
       ORDER BY c.category_name, FIELD(s.priority, 'Low', 'Medium', 'High', 'Critical')`
    );
    return res.json({ policies: rows });
  } catch (err) {
    return next(err);
  }
});

router.patch('/sla-policies', authenticate, requireAgent, async (req, res, next) => {
  try {
    const categoryId = positiveInt(req.body?.category_id);
    const priority = req.body?.priority;
    const slaHours = Number(req.body?.sla_hours);

    if (!categoryId) {
      return res.status(400).json({ error: 'category_id is required' });
    }
    if (!PRIORITIES.includes(priority)) {
      return res.status(400).json({ error: 'priority must be Low, Medium, High, or Critical' });
    }
    if (!Number.isFinite(slaHours) || slaHours <= 0 || slaHours > 8760) {
      return res.status(400).json({ error: 'sla_hours must be a number greater than 0 and at most 8760' });
    }

    const [result] = await pool.query(
      'UPDATE sla_policies SET sla_hours = ? WHERE category_id = ? AND priority = ?',
      [slaHours, categoryId, priority]
    );
    if (!result.affectedRows) {
      return res.status(404).json({ error: 'SLA policy not found' });
    }

    const [rows] = await pool.query(
      `SELECT s.category_id, c.category_name, s.priority, s.sla_hours
       FROM sla_policies s
       INNER JOIN categories c ON c.category_id = s.category_id
       WHERE s.category_id = ? AND s.priority = ?`,
      [categoryId, priority]
    );
    return res.json({ policy: rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.get('/assets', authenticate, async (req, res, next) => {
  try {
    const params = [];
    let where = '';
    if (req.user.role === 'user') {
      where = 'WHERE ast.assigned_user_id = ?';
      params.push(req.user.id);
    }

    const [rows] = await pool.query(
      `SELECT ast.asset_id, ast.asset_tag, ast.asset_type, ast.model, ast.assigned_user_id,
              u.full_name AS assigned_user_name, u.email AS assigned_user_email,
              d.dept_name,
              (
                SELECT COUNT(*)
                FROM tickets t
                WHERE t.asset_id = ast.asset_id
              ) AS incident_count
       FROM assets ast
       LEFT JOIN users u ON u.user_id = ast.assigned_user_id
       LEFT JOIN departments d ON d.dept_id = u.dept_id
       ${where}
       ORDER BY ast.asset_tag`,
      params
    );
    return res.json({ assets: rows });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
