const express = require('express');
const { pool } = require('../db');
const { authenticate, requireAgent } = require('../middleware/auth');
const { PRIORITIES, STATUSES, text, positiveInt, optionalPositiveInt } = require('../../../utils/validate');

const router = express.Router();

const TICKET_SELECT = `
  SELECT
    t.ticket_id, t.title, t.description, t.priority, t.status, t.created_at, t.resolved_at,
    t.requester_id, t.agent_id, t.category_id, t.asset_id,
    u.full_name AS requester_name, u.email AS requester_email,
    d.dept_name,
    a.agent_name, a.support_tier,
    c.category_name,
    ast.asset_tag, ast.asset_type, ast.model AS asset_model,
    s.sla_hours,
    ROUND(TIMESTAMPDIFF(MINUTE, t.created_at, COALESCE(t.resolved_at, NOW())) / 60.0, 2) AS elapsed_hours,
    (TIMESTAMPDIFF(MINUTE, t.created_at, COALESCE(t.resolved_at, NOW())) / 60.0 > s.sla_hours) AS sla_breached
  FROM tickets t
  INNER JOIN users u ON u.user_id = t.requester_id
  LEFT JOIN departments d ON d.dept_id = u.dept_id
  LEFT JOIN agents a ON a.agent_id = t.agent_id
  LEFT JOIN categories c ON c.category_id = t.category_id
  LEFT JOIN assets ast ON ast.asset_id = t.asset_id
  LEFT JOIN sla_policies s ON s.category_id = t.category_id AND s.priority = t.priority
`;

function likeTerm(value) {
  return `%${String(value).replace(/[\\%_]/g, '\\$&')}%`;
}

async function loadTicket(id) {
  const [rows] = await pool.query(`${TICKET_SELECT} WHERE t.ticket_id = ?`, [id]);
  return rows[0] || null;
}

function canView(user, ticket) {
  if (!ticket) return false;
  if (user.role === 'agent') return true;
  return Number(ticket.requester_id) === Number(user.id);
}

router.get('/', authenticate, async (req, res, next) => {
  try {
    const where = [];
    const params = [];

    if (req.user.role === 'user') {
      where.push('t.requester_id = ?');
      params.push(req.user.id);
    } else {
      const status = req.query.status;
      const priority = req.query.priority;
      const search = text(req.query.search);
      const categoryId = req.query.category_id ? positiveInt(req.query.category_id) : null;

      if (status) {
        if (!STATUSES.includes(status)) {
          return res.status(400).json({ error: 'Invalid status filter' });
        }
        where.push('t.status = ?');
        params.push(status);
      }
      if (priority) {
        if (!PRIORITIES.includes(priority)) {
          return res.status(400).json({ error: 'Invalid priority filter' });
        }
        where.push('t.priority = ?');
        params.push(priority);
      }
      if (req.query.category_id) {
        if (!categoryId) {
          return res.status(400).json({ error: 'Invalid category_id filter' });
        }
        where.push('t.category_id = ?');
        params.push(categoryId);
      }
      if (search) {
        where.push("(t.title LIKE ? ESCAPE '\\\\' OR t.description LIKE ? ESCAPE '\\\\' OR CAST(t.ticket_id AS CHAR) LIKE ? ESCAPE '\\\\')");
        const term = likeTerm(search);
        params.push(term, term, term);
      }
    }

    const sql = `${TICKET_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY t.ticket_id DESC`;
    const [rows] = await pool.query(sql, params);
    return res.json({ tickets: rows });
  } catch (err) {
    return next(err);
  }
});

router.post('/', authenticate, async (req, res, next) => {
  try {
    const title = text(req.body?.title);
    const description = text(req.body?.description);
    const priority = req.body?.priority;
    const categoryId = positiveInt(req.body?.category_id);
    const assetId = optionalPositiveInt(req.body?.asset_id);

    if (title.length < 3 || title.length > 200) {
      return res.status(400).json({ error: 'title must be between 3 and 200 characters' });
    }
    if (description.length < 10) {
      return res.status(400).json({ error: 'description must be at least 10 characters' });
    }
    if (!PRIORITIES.includes(priority)) {
      return res.status(400).json({ error: 'priority must be Low, Medium, High, or Critical' });
    }
    if (!categoryId) {
      return res.status(400).json({ error: 'category_id is required' });
    }
    if (req.body?.asset_id !== undefined && req.body?.asset_id !== null && req.body?.asset_id !== '' && !assetId) {
      return res.status(400).json({ error: 'asset_id is invalid' });
    }

    const [categories] = await pool.query('SELECT category_id FROM categories WHERE category_id = ?', [categoryId]);
    if (!categories.length) {
      return res.status(400).json({ error: 'Category not found' });
    }

    let requesterId;
    let agentId = null;

    if (req.user.role === 'user') {
      requesterId = req.user.id;
    } else {
      requesterId = positiveInt(req.body?.requester_id);
      if (!requesterId) {
        return res.status(400).json({ error: 'requester_id is required when an agent opens a ticket' });
      }
      const [users] = await pool.query('SELECT user_id FROM users WHERE user_id = ?', [requesterId]);
      if (!users.length) {
        return res.status(400).json({ error: 'Requester not found' });
      }
      if (req.body?.agent_id !== undefined && req.body?.agent_id !== null && req.body?.agent_id !== '') {
        agentId = positiveInt(req.body.agent_id);
        if (!agentId) {
          return res.status(400).json({ error: 'agent_id is invalid' });
        }
        const [agents] = await pool.query('SELECT agent_id FROM agents WHERE agent_id = ?', [agentId]);
        if (!agents.length) {
          return res.status(400).json({ error: 'Agent not found' });
        }
      }
    }

    if (assetId) {
      const [assets] = await pool.query(
        'SELECT asset_id, assigned_user_id FROM assets WHERE asset_id = ?',
        [assetId]
      );
      if (!assets.length) {
        return res.status(400).json({ error: 'Asset not found' });
      }
      if (req.user.role === 'user' && assets[0].assigned_user_id && Number(assets[0].assigned_user_id) !== Number(req.user.id)) {
        return res.status(403).json({ error: 'You can only attach assets assigned to you' });
      }
    }

    const [result] = await pool.query(
      `INSERT INTO tickets
        (title, description, priority, status, created_at, resolved_at, requester_id, agent_id, category_id, asset_id)
       VALUES (?, ?, ?, 'Open', NOW(), NULL, ?, ?, ?, ?)`,
      [title, description, priority, requesterId, agentId, categoryId, assetId]
    );

    const ticket = await loadTicket(result.insertId);
    return res.status(201).json({ ticket });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const id = positiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid ticket id' });
    }
    const ticket = await loadTicket(id);
    if (!ticket || !canView(req.user, ticket)) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    const [comments] = await pool.query(
      `SELECT
         c.comment_id, c.ticket_id, c.author_type, c.author_id, c.comment_text, c.created_at,
         CASE WHEN c.author_type = 'User' THEN u.full_name ELSE COALESCE(a.agent_name, 'Administrator') END AS author_name
       FROM ticket_comments c
       LEFT JOIN users u ON c.author_type = 'User' AND u.user_id = c.author_id
       LEFT JOIN agents a ON c.author_type = 'Agent' AND a.agent_id = c.author_id
       WHERE c.ticket_id = ?
       ORDER BY c.created_at ASC, c.comment_id ASC`,
      [id]
    );

    return res.json({ ticket, comments });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', authenticate, requireAgent, async (req, res, next) => {
  try {
    const id = positiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid ticket id' });
    }

    const hasStatus = Object.prototype.hasOwnProperty.call(req.body || {}, 'status');
    const hasAgent = Object.prototype.hasOwnProperty.call(req.body || {}, 'agent_id');
    if (!hasStatus && !hasAgent) {
      return res.status(400).json({ error: 'Provide status and/or agent_id to update' });
    }

    const [existingRows] = await pool.query('SELECT ticket_id, status FROM tickets WHERE ticket_id = ?', [id]);
    if (!existingRows.length) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    const sets = [];
    const params = [];

    if (hasStatus) {
      const status = req.body.status;
      if (!STATUSES.includes(status)) {
        return res.status(400).json({ error: 'status must be Open, In Progress, Resolved, or Closed' });
      }
      if (status !== existingRows[0].status) {
        sets.push('status = ?');
        params.push(status);
        if (status === 'Resolved') {
          sets.push('resolved_at = NOW()');
        } else if (status === 'Closed') {
          sets.push('resolved_at = COALESCE(resolved_at, NOW())');
        } else {
          sets.push('resolved_at = NULL');
        }
      }
    }

    if (hasAgent) {
      const raw = req.body.agent_id;
      if (raw === null || raw === '') {
        sets.push('agent_id = NULL');
      } else {
        const agentId = positiveInt(raw);
        if (!agentId) {
          return res.status(400).json({ error: 'agent_id is invalid' });
        }
        const [agents] = await pool.query('SELECT agent_id FROM agents WHERE agent_id = ?', [agentId]);
        if (!agents.length) {
          return res.status(400).json({ error: 'Agent not found' });
        }
        sets.push('agent_id = ?');
        params.push(agentId);
      }
    }

    if (sets.length) {
      params.push(id);
      await pool.query(`UPDATE tickets SET ${sets.join(', ')} WHERE ticket_id = ?`, params);
    }
    const ticket = await loadTicket(id);
    return res.json({ ticket });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const id = positiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid ticket id' });
    }
    const ticket = await loadTicket(id);
    if (!ticket || !canView(req.user, ticket)) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    if (req.user.role === 'user' && ticket.status !== 'Open') {
      return res.status(403).json({ error: 'You can only delete tickets that are still Open' });
    }
    await pool.query('DELETE FROM tickets WHERE ticket_id = ?', [id]);
    return res.json({ deleted: id });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/comments', authenticate, async (req, res, next) => {
  try {
    const id = positiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid ticket id' });
    }
    const commentText = text(req.body?.comment_text);
    if (commentText.length < 1 || commentText.length > 5000) {
      return res.status(400).json({ error: 'comment_text must be between 1 and 5000 characters' });
    }

    const ticket = await loadTicket(id);
    if (!ticket || !canView(req.user, ticket)) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    const authorType = req.user.role === 'agent' ? 'Agent' : 'User';
    const [result] = await pool.query(
      `INSERT INTO ticket_comments (ticket_id, author_type, author_id, comment_text, created_at)
       VALUES (?, ?, ?, ?, NOW())`,
      [id, authorType, req.user.id, commentText]
    );

    const [rows] = await pool.query(
      `SELECT
         c.comment_id, c.ticket_id, c.author_type, c.author_id, c.comment_text, c.created_at,
         CASE WHEN c.author_type = 'User' THEN u.full_name ELSE COALESCE(a.agent_name, 'Administrator') END AS author_name
       FROM ticket_comments c
       LEFT JOIN users u ON c.author_type = 'User' AND u.user_id = c.author_id
       LEFT JOIN agents a ON c.author_type = 'Agent' AND a.agent_id = c.author_id
       WHERE c.comment_id = ?`,
      [result.insertId]
    );
    return res.status(201).json({ comment: rows[0] });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
