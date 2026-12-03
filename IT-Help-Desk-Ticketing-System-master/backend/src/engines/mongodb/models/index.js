const { mongoose } = require('../db');

const { Schema, model } = mongoose;
const opts = { versionKey: false };

const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
const STATUSES = ['Open', 'In Progress', 'Pending', 'Resolved', 'Closed'];

// Every collection keeps a numeric id (dept_id, ticket_id, …) so URLs stay short
// (/tickets/21) and the frontend contract is unchanged. Ids come from `counters`.
const counterSchema = new Schema({ _id: String, seq: { type: Number, default: 0 } }, opts);
const Counter = model('Counter', counterSchema, 'counters');

async function nextId(name) {
  const doc = await Counter.findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  ).lean();
  return doc.seq;
}

const departmentSchema = new Schema({
  dept_id: { type: Number, required: true, unique: true },
  dept_name: { type: String, required: true, maxlength: 100 },
  location: { type: String, maxlength: 100 },
}, opts);

const userSchema = new Schema({
  user_id: { type: Number, required: true, unique: true },
  full_name: { type: String, required: true, maxlength: 120 },
  email: { type: String, required: true, unique: true, lowercase: true, maxlength: 150 },
  dept_id: { type: Number, index: true },
}, opts);

const agentSchema = new Schema({
  agent_id: { type: Number, required: true, unique: true },
  agent_name: { type: String, required: true, maxlength: 120 },
  email: { type: String, required: true, unique: true, lowercase: true, maxlength: 150 },
  support_tier: { type: String, required: true, enum: ['L1', 'L2', 'L3'] },
  specialization: { type: String, maxlength: 100, default: null },
}, opts);

const categorySchema = new Schema({
  category_id: { type: Number, required: true, unique: true },
  category_name: { type: String, required: true, maxlength: 100 },
  description: { type: String, maxlength: 255 },
}, opts);

const slaPolicySchema = new Schema({
  category_id: { type: Number, required: true },
  priority: { type: String, required: true, enum: PRIORITIES },
  sla_hours: { type: Number, required: true, min: 0.1, max: 8760 },
}, opts);
slaPolicySchema.index({ category_id: 1, priority: 1 }, { unique: true });

const assetSchema = new Schema({
  asset_id: { type: Number, required: true, unique: true },
  asset_tag: { type: String, required: true, unique: true, maxlength: 30 },
  asset_type: { type: String, required: true, maxlength: 50 },
  model: { type: String, maxlength: 100 },
  assigned_user_id: { type: Number, default: null, index: true },
}, opts);

const ticketSchema = new Schema({
  ticket_id: { type: Number, required: true, unique: true },
  title: { type: String, required: true, maxlength: 255 },
  description: { type: String, default: '' },
  priority: { type: String, required: true, enum: PRIORITIES, default: 'Medium' },
  status: { type: String, required: true, enum: STATUSES, default: 'Open' },
  created_at: { type: Date, required: true, default: Date.now },
  resolved_at: { type: Date, default: null },
  requester_id: { type: Number, required: true, index: true },
  agent_id: { type: Number, default: null, index: true },
  category_id: { type: Number, default: null, index: true },
  asset_id: { type: Number, default: null, index: true },
}, opts);
ticketSchema.index({ status: 1 });
ticketSchema.index({ priority: 1 });

const commentSchema = new Schema({
  comment_id: { type: Number, required: true, unique: true },
  ticket_id: { type: Number, required: true, index: true },
  author_type: { type: String, required: true, enum: ['User', 'Agent'] },
  author_id: { type: Number, required: true },
  comment_text: { type: String, required: true, maxlength: 5000 },
  created_at: { type: Date, required: true, default: Date.now },
}, opts);

const accountSchema = new Schema({
  account_id: { type: Number, required: true, unique: true },
  email: { type: String, required: true, unique: true, lowercase: true, maxlength: 150 },
  password_hash: { type: String, required: true },
  role: { type: String, required: true, enum: ['admin', 'agent', 'employee'] },
  user_id: { type: Number, default: null },
  agent_id: { type: Number, default: null },
  created_at: { type: Date, default: Date.now },
  last_login_at: { type: Date, default: null },
}, opts);

module.exports = {
  PRIORITIES,
  STATUSES,
  nextId,
  Counter,
  Department: model('Department', departmentSchema, 'departments'),
  User: model('User', userSchema, 'users'),
  Agent: model('Agent', agentSchema, 'agents'),
  Category: model('Category', categorySchema, 'categories'),
  SlaPolicy: model('SlaPolicy', slaPolicySchema, 'sla_policies'),
  Asset: model('Asset', assetSchema, 'assets'),
  Ticket: model('Ticket', ticketSchema, 'tickets'),
  Comment: model('Comment', commentSchema, 'ticket_comments'),
  Account: model('Account', accountSchema, 'auth_accounts'),
};
