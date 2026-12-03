export function ticketNo(id) {
  return `#${id}`;
}

export function formatWhen(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const day = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${day}, ${time}`;
}

export function timeAgo(value) {
  if (!value) return '—';
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (!Number.isFinite(minutes)) return '—';
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export function hoursLabel(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  if (number >= 48) return `${(number / 24).toFixed(1)}d`;
  return `${number.toFixed(1)}h`;
}

export function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export const DEMO_ACCOUNTS = [
  { key: 'employee', label: 'Employee', person: 'Aarav Mehta', email: 'aarav.mehta@company.com', password: 'Employee@123' },
  { key: 'agent', label: 'IT agent', person: 'Tanvi Desai', email: 'tanvi.desai@helpdesk.com', password: 'Agent@123' },
  { key: 'admin', label: 'IT admin', person: 'Administrator', email: 'admin@helpdesk.com', password: 'Admin@123' },
];
