/** Calendar helpers for the plan. Dates are "2026-12-05", months "2026-12". */

const pad = (value: number) => String(value).padStart(2, '0');

export const toDateKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const todayKey = () => toDateKey(new Date());

export const monthOf = (date: string) => date.slice(0, 7);

/** Local midnight of a date key, so labels never shift a day. */
export const parseDateKey = (date: string) => {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day);
};

export function addMonths(month: string, amount: number) {
  const [year, monthNumber] = month.split('-').map(Number);
  const next = new Date(year, monthNumber - 1 + amount, 1);
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}`;
}

export function addDays(date: string, amount: number) {
  const next = parseDateKey(date);
  next.setDate(next.getDate() + amount);
  return toDateKey(next);
}

export function daysInMonth(month: string) {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(year, monthNumber, 0).getDate();
}

export const monthLabel = (month: string, style: 'long' | 'short' = 'long') =>
  parseDateKey(`${month}-01`).toLocaleDateString(undefined, { month: style, year: 'numeric' });

export const dateLabel = (date: string, style: 'long' | 'short' = 'long') =>
  parseDateKey(date).toLocaleDateString(
    undefined,
    style === 'long' ? { weekday: 'long', month: 'long', day: 'numeric' } : { weekday: 'short', month: 'short', day: 'numeric' },
  );

/** The dates shown for a month: whole weeks from Sunday, padded with nulls. */
export function calendarCells(month: string): Array<string | null> {
  const first = parseDateKey(`${month}-01`).getDay();
  const count = daysInMonth(month);
  const cells: Array<string | null> = Array.from({ length: first }, () => null);
  for (let day = 1; day <= count; day += 1) cells.push(`${month}-${pad(day)}`);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export type DayState = 'empty' | 'draft' | 'scheduled' | 'live';

/** Where a day stands: not written, written, published for a later date, or in the app now. */
export function dayState(day: { status: string; releaseAt: string | null } | undefined, now = Date.now()): DayState {
  if (!day) return 'empty';
  if (day.status !== 'published') return 'draft';
  return day.releaseAt && new Date(day.releaseAt).getTime() > now ? 'scheduled' : 'live';
}

export const DAY_STATE_LABELS: Record<DayState, string> = {
  empty: 'Not written',
  draft: 'Draft',
  scheduled: 'Scheduled',
  live: 'Live',
};
