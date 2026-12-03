const express = require('express');
const {
  Ticket, Comment, Category, User, Agent, Asset, nextId,
} = require('../models');
const { authenticate, requireAgent } = require('../middleware/auth');
const {
  PRIORITIES, STATUSES, text, positiveInt, optionalPositiveInt,
} = require('../../../utils/validate');
const { enrichTickets, enrichComments } = require('../utils/lookups');

const router = express.Router();

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function loadTicket(id) {
  const doc = await Ticket.findOne({ ticket_id: id }).lean();
  if (!doc) return null;
  const [ticket] = await enrichTickets([doc]);
  return ticket || null;
}

function canView(user, ticket) {
  if (!ticket) return false;
  if (user.role === 'agent') return true;
  return Number(ticket.requester_id) === Number(user.id);
}

router.get('/', authenticate, async (req, res, next) => {
  try {
    const filter = {};

    if (req.user.role === 'user') {
      filter.requester_id = req.user.id;
    } else {
      const { status, priority } = req.query;
      const search = text(req.query.search);

      if (status) {
        if (!STATUSES.includes(status)) {
          return res.status(400).json({ error: 'Invalid status filter' });
        }
        filter.status = status;
      }
      if (priority) {
        if (!PRIORITIES.includes(priority)) {
          return res.status(400).json({ error: 'Invalid priority filter' });
        }
        filter.priority = priority;
      }
      if (req.query.category_id) {
        const categoryId = positiveInt(req.query.category_id);
        if (!categoryId) {
          return res.status(400).json({ error: 'Invalid category_id filter' });
        }
        filter.category_id = categoryId;
      }
      if (search) {
        const pattern = new RegExp(escapeRegex(search), 'i');
        const or = [{ title: pattern }, { description: pattern }];
        const asNumber = positiveInt(search.replace(/^#/, ''));
        if (asNumber) or.push({ ticket_id: asNumber });
        filter.$or = or;
      }
    }

    const docs = await Ticket.find(filter).sort({ ticket_id: -1 }).lean();
    return res.json({ tickets: await enrichTickets(docs) });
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
    if (!(await Category.exists({ category_id: categoryId }))) {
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
      if (!(await User.exists({ user_id: requesterId }))) {
        return res.status(400).json({ error: 'Requester not found' });
      }
      if (req.body?.agent_id !== undefined && req.body?.agent_id !== null && req.body?.agent_id !== '') {
        agentId = positiveInt(req.body.agent_id);
        if (!agentId) {
          return res.status(400).json({ error: 'agent_id is invalid' });
        }
        if (!(await Agent.exists({ agent_id: agentId }))) {
          return res.status(400).json({ error: 'Agent not found' });
        }
      }
    }

    if (assetId) {
      const asset = await Asset.findOne({ asset_id: assetId }).lean();
      if (!asset) {
        return res.status(400).json({ error: 'Asset not found' });
      }
      if (req.user.role === 'user' && asset.assigned_user_id && Number(asset.assigned_user_id) !== Number(req.user.id)) {
        return res.status(403).json({ error: 'You can only attach assets assigned to you' });
      }
    }

    const ticketId = await nextId('tickets');
    await Ticket.create({
      ticket_id: ticketId,
      title,
      description,
      priority,
      status: 'Open',
      created_at: new Date(),
      resolved_at: null,
      requester_id: requesterId,
      agent_id: agentId,
      category_id: categoryId,
      asset_id: assetId,
    });

    return res.status(201).json({ ticket: await loadTicket(ticketId) });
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
    const docs = await Comment.find({ ticket_id: id }).sort({ created_at: 1, comment_id: 1 }).lean();
    return res.json({ ticket, comments: await enrichComments(docs) });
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

    const existing = await Ticket.findOne({ ticket_id: id }).lean();
    if (!existing) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    const set = {};

    if (hasStatus) {
      const { status } = req.body;
      if (!STATUSES.includes(status)) {
        return res.status(400).json({ error: 'status must be Open, In Progress, Pending, Resolved, or Closed' });
      }
      if (status !== existing.status) {
        set.status = status;
        if (status === 'Resolved') {
          set.resolved_at = new Date();
        } else if (status === 'Closed') {
          set.resolved_at = existing.resolved_at || new Date();
        } else {
          set.resolved_at = null;
        }
      }
    }

    if (hasAgent) {
      const raw = req.body.agent_id;
      if (raw === null || raw === '') {
        set.agent_id = null;
      } else {
        const agentId = positiveInt(raw);
        if (!agentId) {
          return res.status(400).json({ error: 'agent_id is invalid' });
        }
        if (!(await Agent.exists({ agent_id: agentId }))) {
          return res.status(400).json({ error: 'Agent not found' });
        }
        set.agent_id = agentId;
      }
    }

    if (Object.keys(set).length) {
      await Ticket.updateOne({ ticket_id: id }, { $set: set });
    }
    return res.json({ ticket: await loadTicket(id) });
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
    await Comment.deleteMany({ ticket_id: id });
    await Ticket.deleteOne({ ticket_id: id });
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

    const doc = await Comment.create({
      comment_id: await nextId('ticket_comments'),
      ticket_id: id,
      author_type: req.user.role === 'agent' ? 'Agent' : 'User',
      author_id: req.user.id,
      comment_text: commentText,
      created_at: new Date(),
    });
    const [comment] = await enrichComments([doc.toObject()]);
    return res.status(201).json({ comment });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
