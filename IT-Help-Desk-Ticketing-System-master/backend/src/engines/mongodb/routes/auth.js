const express = require('express');
const {
  User, Agent, Department, Account, nextId,
} = require('../models');
const { authenticate, signToken, loadProfile } = require('../middleware/auth');
const { hashPassword, verifyPassword } = require('../../../utils/password');
const { EMAIL_RE, TIERS, text, positiveInt } = require('../../../utils/validate');

const router = express.Router();

router.post('/register', async (req, res, next) => {
  // MongoDB transactions need a replica set, so we undo partial writes by hand.
  let createdUserId = null;
  let createdAgentId = null;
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

    if (await Account.exists({ email })) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const passwordHash = hashPassword(password);
    let accountDoc;

    if (role === 'user') {
      const deptId = positiveInt(req.body?.dept_id);
      if (!deptId) {
        return res.status(400).json({ error: 'Please choose a department' });
      }
      if (!(await Department.exists({ dept_id: deptId }))) {
        return res.status(400).json({ error: 'Department not found' });
      }
      const userId = await nextId('users');
      await User.create({ user_id: userId, full_name: fullName, email, dept_id: deptId });
      createdUserId = userId;
      accountDoc = { email, password_hash: passwordHash, role: 'employee', user_id: userId };
    } else {
      const supportTier = req.body?.support_tier;
      const specialization = text(req.body?.specialization);
      if (!TIERS.includes(supportTier)) {
        return res.status(400).json({ error: 'support_tier must be L1, L2, or L3' });
      }
      const agentId = await nextId('agents');
      await Agent.create({
        agent_id: agentId, agent_name: fullName, email, support_tier: supportTier, specialization: specialization || null,
      });
      createdAgentId = agentId;
      accountDoc = { email, password_hash: passwordHash, role: 'agent', agent_id: agentId };
    }

    const account = await Account.create({ account_id: await nextId('auth_accounts'), ...accountDoc });
    const plain = account.toObject();
    const user = await loadProfile(plain);
    return res.status(201).json({ token: signToken(plain), user });
  } catch (err) {
    if (createdUserId) await User.deleteOne({ user_id: createdUserId }).catch(() => {});
    if (createdAgentId) await Agent.deleteOne({ agent_id: createdAgentId }).catch(() => {});
    if (err.code === 11000) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = text(req.body?.email).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!EMAIL_RE.test(email) || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const account = await Account.findOne({ email }).lean();
    if (!account || !verifyPassword(password, account.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const user = await loadProfile(account);
    if (!user) {
      return res.status(401).json({ error: 'Account is not linked to a person' });
    }
    await Account.updateOne({ account_id: account.account_id }, { $set: { last_login_at: new Date() } });
    return res.json({ token: signToken(account), user });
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
    const account = await Account.findOne({ account_id: req.user.account_id }).lean();
    if (!account || !verifyPassword(current, account.password_hash)) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }
    await Account.updateOne({ account_id: req.user.account_id }, { $set: { password_hash: hashPassword(fresh) } });
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
