const jwt = require('jsonwebtoken');
const { pool } = require('../db');

function signToken(account) {
  if (!process.env.JWT_SECRET) {
    const error = new Error('JWT secret is not configured');
    error.status = 500;
    throw error;
  }
  return jwt.sign({ account_id: account.account_id }, process.env.JWT_SECRET, { expiresIn: '12h' });
}

// Builds the profile the frontend uses from a row of auth_accounts.
async function loadProfile(account) {
  if (account.role === 'employee') {
    const [rows] = await pool.query(
      `SELECT u.user_id, u.full_name, u.email, u.dept_id, d.dept_name
       FROM users u LEFT JOIN departments d ON d.dept_id = u.dept_id
       WHERE u.user_id = ?`,
      [account.user_id]
    );
    if (!rows.length) return null;
    return {
      account_id: account.account_id,
      id: rows[0].user_id,
      role: 'user',
      is_admin: false,
      name: rows[0].full_name,
      full_name: rows[0].full_name,
      email: rows[0].email,
      dept_id: rows[0].dept_id,
      dept_name: rows[0].dept_name,
    };
  }
  if (account.role === 'agent') {
    const [rows] = await pool.query(
      'SELECT agent_id, agent_name, email, support_tier, specialization FROM agents WHERE agent_id = ?',
      [account.agent_id]
    );
    if (!rows.length) return null;
    return {
      account_id: account.account_id,
      id: rows[0].agent_id,
      role: 'agent',
      is_admin: false,
      name: rows[0].agent_name,
      agent_name: rows[0].agent_name,
      full_name: rows[0].agent_name,
      email: rows[0].email,
      support_tier: rows[0].support_tier,
      specialization: rows[0].specialization,
    };
  }
  if (account.role === 'admin') {
    // Admin sees everything an agent sees. id 0 = "system" author on comments.
    return {
      account_id: account.account_id,
      id: 0,
      role: 'agent',
      is_admin: true,
      name: 'Administrator',
      full_name: 'Administrator',
      email: account.email,
      support_tier: 'Admin',
      specialization: 'Administration',
    };
  }
  return null;
}

async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!process.env.JWT_SECRET) {
      return res.status(500).json({ error: 'JWT secret is not configured' });
    }

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    const accountId = Number(payload.account_id);
    if (!Number.isInteger(accountId) || accountId <= 0) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    const [accounts] = await pool.query('SELECT * FROM auth_accounts WHERE account_id = ?', [accountId]);
    const profile = accounts.length ? await loadProfile(accounts[0]) : null;
    if (!profile) {
      return res.status(401).json({ error: 'Account no longer exists' });
    }
    req.user = profile;
    return next();
  } catch (err) {
    return next(err);
  }
}

function requireAgent(req, res, next) {
  if (!req.user || req.user.role !== 'agent') {
    return res.status(403).json({ error: 'IT agent access required' });
  }
  return next();
}

module.exports = { authenticate, requireAgent, signToken, loadProfile };
