const express = require('express');
const { pool } = require('../db');
const { authenticate, signToken, loadProfile } = require('../middleware/auth');
const { hashPassword, verifyPassword } = require('../../../utils/password');
const { EMAIL_RE, TIERS, text, positiveInt } = require('../../../utils/validate');

const router = express.Router();

router.post('/register', async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const role = req.body?.role;
    const fullName = text(req.body?.full_name);
    const email = text(req.body?.email).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (role !== 'user' && role !== 'agent') {
      return res.status(400).json({ error: 'role must be user or agent' });
    }
    if (fullName.length < 2 || fullName.length > 120) {
      return res.status(400).json({ error: 'Full name must be between 2 and 120 characters' });
    }
    if (!EMAIL_RE.test(email) || email.length > 150) {
      return res.status(400).json({ error: 'A valid email is required' });
    }
    if (password.length < 6 || password.length > 72) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const [existing] = await conn.query('SELECT account_id FROM auth_accounts WHERE email = ?', [email]);
    if (existing.length) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const passwordHash = hashPassword(password);
    await conn.beginTransaction();
    let accountId;

    if (role === 'user') {
      const deptId = positiveInt(req.body?.dept_id);
      if (!deptId) {
        await conn.rollback();
        return res.status(400).json({ error: 'Please choose a department' });
      }
      const [departments] = await conn.query('SELECT dept_id FROM departments WHERE dept_id = ?', [deptId]);
      if (!departments.length) {
        await conn.rollback();
        return res.status(400).json({ error: 'Department not found' });
      }
      const [result] = await conn.query(
        'INSERT INTO users (full_name, email, dept_id) VALUES (?, ?, ?)',
        [fullName, email, deptId]
      );
      const [acc] = await conn.query(
        "INSERT INTO auth_accounts (email, password_hash, role, user_id) VALUES (?, ?, 'employee', ?)",
        [email, passwordHash, result.insertId]
      );
      accountId = acc.insertId;
    } else {
      const supportTier = req.body?.support_tier;
      const specialization = text(req.body?.specialization);
      if (!TIERS.includes(supportTier)) {
        await conn.rollback();
        return res.status(400).json({ error: 'support_tier must be L1, L2, or L3' });
      }
      const [result] = await conn.query(
        'INSERT INTO agents (agent_name, email, support_tier, specialization) VALUES (?, ?, ?, ?)',
        [fullName, email, supportTier, specialization || null]
      );
      const [acc] = await conn.query(
        "INSERT INTO auth_accounts (email, password_hash, role, agent_id) VALUES (?, ?, 'agent', ?)",
        [email, passwordHash, result.insertId]
      );
      accountId = acc.insertId;
    }

    await conn.commit();
    const [accounts] = await pool.query('SELECT * FROM auth_accounts WHERE account_id = ?', [accountId]);
    const user = await loadProfile(accounts[0]);
    return res.status(201).json({ token: signToken(accounts[0]), user });
  } catch (err) {
    await conn.rollback().catch(() => {});
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    return next(err);
  } finally {
    conn.release();
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = text(req.body?.email).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!EMAIL_RE.test(email) || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const [accounts] = await pool.query('SELECT * FROM auth_accounts WHERE email = ?', [email]);
    if (!accounts.length || !verifyPassword(password, accounts[0].password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const user = await loadProfile(accounts[0]);
    if (!user) {
      return res.status(401).json({ error: 'Account is not linked to a person' });
    }
    await pool.query('UPDATE auth_accounts SET last_login_at = NOW() WHERE account_id = ?', [accounts[0].account_id]);
    return res.json({ token: signToken(accounts[0]), user });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', authenticate, (req, res) => res.json({ user: req.user }));

router.put('/password', authenticate, async (req, res, next) => {
  try {
    const current = typeof req.body?.current_password === 'string' ? req.body.current_password : '';
    const fresh = typeof req.body?.new_password === 'string' ? req.body.new_password : '';
    if (!current || fresh.length < 6 || fresh.length > 72) {
      return res.status(400).json({ error: 'New password must be at least 6 characters' });
    }
    const [rows] = await pool.query('SELECT password_hash FROM auth_accounts WHERE account_id = ?', [req.user.account_id]);
    if (!rows.length || !verifyPassword(current, rows[0].password_hash)) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }
    await pool.query('UPDATE auth_accounts SET password_hash = ? WHERE account_id = ?', [hashPassword(fresh), req.user.account_id]);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
