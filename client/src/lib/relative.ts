import { daysUntil, formatDate } from '@taskmaster/shared';

/** "Today", "Tomorrow", "In 3 days", "2 days overdue", or DD-MM-YYYY for far dates. */
export function dueLabel(iso: string, today = new Date()): string {
  const d = daysUntil(iso, today);
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d === -1) return 'Yesterday';
  if (d > 1 && d <= 6) return `In ${d} days`;
  return formatDate(iso);
}

export function timeAgo(value: string, now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - new Date(value).getTime()) / 1000));
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(value);
}
