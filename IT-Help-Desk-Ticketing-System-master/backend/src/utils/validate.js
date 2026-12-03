const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
const STATUSES = ['Open', 'In Progress', 'Pending', 'Resolved', 'Closed'];
const TIERS = ['L1', 'L2', 'L3'];
const ROLES = ['user', 'agent'];

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function positiveInt(value) {
  const number = Number(value);
  if (!Number.isInteger(number) || number <= 0) return null;
  return number;
}

function optionalPositiveInt(value) {
  if (value === undefined || value === null || value === '') return null;
  return positiveInt(value);
}

module.exports = {
  EMAIL_RE,
  PRIORITIES,
  STATUSES,
  TIERS,
  ROLES,
  text,
  positiveInt,
  optionalPositiveInt,
};
