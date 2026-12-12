const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const SHORT_DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(base: Date, days: number): Date {
  const copy = new Date(base);
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function shiftIsoDate(isoDate: string, days: number): string {
  const parsed = new Date(`${isoDate}T12:00:00`);
  return toIsoDate(addDays(Number.isNaN(parsed.getTime()) ? new Date() : parsed, days));
}

export function getDayName(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return 'Monday';
  return DAY_NAMES[parsed.getDay()];
}

export function getShortDayName(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return 'Mon';
  return SHORT_DAY_NAMES[parsed.getDay()];
}

const displayDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

function formatIsoDate(isoDate: string, formatter: Intl.DateTimeFormat) {
  const parsed = new Date(`${isoDate}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? isoDate : formatter.format(parsed);
}

export function formatDisplayDate(isoDate: string): string {
  return formatIsoDate(isoDate, displayDate);
}

export function formatShortDate(isoDate: string): string {
  return formatIsoDate(isoDate, shortDate);
}

/**
 * Returns the 7 days of the current week (Monday -> Sunday) containing `anchorDate`.
 */
export function getWeekDates(anchorDate: Date = new Date()): string[] {
  const dayIndex = anchorDate.getDay(); // 0 (Sun) - 6 (Sat)
  const diffToMonday = dayIndex === 0 ? -6 : 1 - dayIndex;
  const monday = addDays(anchorDate, diffToMonday);
  return Array.from({ length: 7 }, (_, i) => toIsoDate(addDays(monday, i)));
}

export function isWithinNextDays(isoDate: string, days: number, fromDate = new Date()): boolean {
  const startIso = toIsoDate(fromDate);
  const endIso = toIsoDate(addDays(fromDate, days));
  return isoDate >= startIso && isoDate <= endIso;
}

export function isIsoCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
