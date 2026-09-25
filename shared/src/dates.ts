/**
 * Date helpers. Calendar dates travel as ISO `YYYY-MM-DD` strings and are
 * always displayed as `DD-MM-YYYY`.
 */

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date of `d` as YYYY-MM-DD. */
export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** UTC calendar date of `d` as YYYY-MM-DD. */
export function toUTCISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Parses YYYY-MM-DD as a local-midnight Date. */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, days: number): Date {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + days);
  return copy;
}

/** Formats a calendar date or timestamp as DD-MM-YYYY. */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '';
  const d =
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? parseISODate(value)
      : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

/** Formats a timestamp as DD-MM-YYYY, HH:mm (24h). */
export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return `${formatDate(d)}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Whole days from `today` to the calendar date `iso` (negative = in the past). */
export function daysUntil(iso: string, today: Date = new Date()): number {
  const target = parseISODate(iso);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((target.getTime() - start.getTime()) / 86_400_000);
}
