const express = require('express');
const {
  Department, Category, Agent, User, SlaPolicy, Asset, Ticket, PRIORITIES,
} = require('../models');
const { authenticate, requireAgent } = require('../middleware/auth');
const { positiveInt } = require('../../../utils/validate');
const { byKey, uniq } = require('../utils/lookups');

const router = express.Router();
const NO_ID = { _id: 0 };

// { [key]: count } from a $group, e.g. active tickets per agent.
async function countBy(field, match = {}) {
  const rows = await Ticket.aggregate([
    { $match: { $and: [match, { [field]: { $ne: null } }] } },
    { $group: { _id: `$${field}`, count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((row) => [row._id, row.count]));
}

router.get('/departments', async (req, res, next) => {
  try {
    const departments = await Department.find({}, NO_ID).sort({ dept_name: 1 }).lean();
    return res.json({ departments });
  } catch (err) {
    return next(err);
  }
});

router.get('/categories', authenticate, async (req, res, next) => {
  try {
    const categories = await Category.find({}, NO_ID).sort({ category_name: 1 }).lean();
    return res.json({ categories });
  } catch (err) {
    return next(err);
  }
});

router.get('/agents', authenticate, requireAgent, async (req, res, next) => {
  try {
    const [agents, load] = await Promise.all([
      Agent.find({}, NO_ID).sort({ support_tier: 1, agent_name: 1 }).lean(),
      countBy('agent_id', { status: { $in: ['Open', 'In Progress'] } }),
    ]);
    return res.json({
      agents: agents.map((a) => ({ ...a, active_load: load.get(a.agent_id) || 0 })),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/users', authenticate, requireAgent, async (req, res, next) => {
  try {
    const users = await User.find({}, NO_ID).sort({ full_name: 1 }).lean();
    const departments = await Department.find({ dept_id: { $in: uniq(users.map((u) => u.dept_id)) } }, NO_ID).lean();
    const deptMap = byKey(departments, 'dept_id');
    return res.json({
      users: users
        .filter((u) => deptMap.has(u.dept_id))
        .map((u) => ({
          ...u,
          dept_name: deptMap.get(u.dept_id).dept_name,
          location: deptMap.get(u.dept_id).location,
        })),
    });
  } catch (err) {
    return next(err);
  }
});

async function policiesWithNames(filter = {}) {
  const [policies, categories] = await Promise.all([
    SlaPolicy.find(filter, NO_ID).lean(),
    Category.find({}, NO_ID).lean(),
  ]);
  const catMap = byKey(categories, 'category_id');
  return policies
    .filter((p) => catMap.has(p.category_id))
    .map((p) => ({
      category_id: p.category_id,
      category_name: catMap.get(p.category_id).category_name,
      priority: p.priority,
      sla_hours: p.sla_hours,
    }))
    .sort((a, b) => a.category_name.localeCompare(b.category_name)
      || PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority));
}

router.get('/sla-policies', authenticate, async (req, res, next) => {
  try {
    return res.json({ policies: await policiesWithNames() });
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

    const result = await SlaPolicy.updateOne(
      { category_id: categoryId, priority },
      { $set: { sla_hours: Math.round(slaHours * 10) / 10 } }
    );
    if (!result.matchedCount) {
      return res.status(404).json({ error: 'SLA policy not found' });
    }
    const [policy] = await policiesWithNames({ category_id: categoryId, priority });
    return res.json({ policy });
  } catch (err) {
    return next(err);
  }
});

router.get('/assets', authenticate, async (req, res, next) => {
  try {
    const filter = req.user.role === 'user' ? { assigned_user_id: req.user.id } : {};
    const assets = await Asset.find(filter, NO_ID).sort({ asset_tag: 1 }).lean();
    const users = await User.find({ user_id: { $in: uniq(assets.map((a) => a.assigned_user_id)) } }, NO_ID).lean();
    const [departments, incidents] = await Promise.all([
      Department.find({ dept_id: { $in: uniq(users.map((u) => u.dept_id)) } }, NO_ID).lean(),
      countBy('asset_id', { asset_id: { $in: assets.map((a) => a.asset_id) } }),
    ]);
    const userMap = byKey(users, 'user_id');
    const deptMap = byKey(departments, 'dept_id');

    return res.json({
      assets: assets.map((a) => {
        const owner = userMap.get(a.assigned_user_id);
        return {
          asset_id: a.asset_id,
          asset_tag: a.asset_tag,
          asset_type: a.asset_type,
          model: a.model,
          assigned_user_id: a.assigned_user_id ?? null,
          assigned_user_name: owner?.full_name ?? null,
          assigned_user_email: owner?.email ?? null,
          dept_name: owner ? deptMap.get(owner.dept_id)?.dept_name ?? null : null,
          incident_count: incidents.get(a.asset_id) || 0,
        };
      }),
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
