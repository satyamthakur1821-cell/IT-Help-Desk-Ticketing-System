const jwt = require('jsonwebtoken');
const { User, Department, Agent, Account } = require('../models');

function signToken(account) {
  if (!process.env.JWT_SECRET) {
    const error = new Error('JWT secret is not configured');
    error.status = 500;
    throw error;
  }
  return jwt.sign({ account_id: account.account_id }, process.env.JWT_SECRET, { expiresIn: '12h' });
}

// Builds the profile the frontend uses from an auth_accounts document.
async function loadProfile(account) {
  if (account.role === 'employee') {
    const person = await User.findOne({ user_id: account.user_id }).lean();
    if (!person) return null;
    const dept = person.dept_id != null ? await Department.findOne({ dept_id: person.dept_id }).lean() : null;
    return {
      account_id: account.account_id,
      id: person.user_id,
      role: 'user',
      is_admin: false,
      name: person.full_name,
      full_name: person.full_name,
      email: person.email,
      dept_id: person.dept_id ?? null,
      dept_name: dept?.dept_name ?? null,
    };
  }
  if (account.role === 'agent') {
    const person = await Agent.findOne({ agent_id: account.agent_id }).lean();
    if (!person) return null;
    return {
      account_id: account.account_id,
      id: person.agent_id,
      role: 'agent',
      is_admin: false,
      name: person.agent_name,
      agent_name: person.agent_name,
      full_name: person.agent_name,
      email: person.email,
      support_tier: person.support_tier,
      specialization: person.specialization,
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

    const account = await Account.findOne({ account_id: accountId }).lean();
    const profile = account ? await loadProfile(account) : null;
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
