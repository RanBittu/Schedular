import type { SubjectCategory } from '@/types/scheduler';
import type { TimetableColor, TimetableRow, TimetableSlot, Weekday, TimetableSchedule, WeeklyTimetable } from '@/types/timetable';

export const weekdays: Weekday[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const timetableColors: Record<TimetableColor, { name: string; hex: string }> = {
  sage: { name: 'Sage', hex: '#CCD5AE' },
  olive: { name: 'Light olive', hex: '#E9EDC9' },
  cream: { name: 'Cream', hex: '#FEFAE0' },
  sand: { name: 'Sand', hex: '#FAEDCD' },
  clay: { name: 'Clay', hex: '#D4A373' },
  peach: { name: 'Peach', hex: '#F6C2A5' },
  rose: { name: 'Rose', hex: '#E7AEB8' },
  gold: { name: 'Soft gold', hex: '#F1D47E' },
  teal: { name: 'Teal', hex: '#93C8BB' },
  sky: { name: 'Sky blue', hex: '#A8CCEB' },
  lavender: { name: 'Lavender', hex: '#C3B6E8' },
  plum: { name: 'Soft plum', hex: '#B995B5' },
};

export function timetableColor(color: TimetableColor) {
  return Object.prototype.hasOwnProperty.call(timetableColors, color) ? timetableColors[color].hex : timetableColors.sage.hex;
}

export const weekPresets = { '5': weekdays.slice(0, 5), '6': weekdays.slice(0, 6), '7': weekdays };
export const emptyTimetable: WeeklyTimetable = { rows: [] };

export function timetableDays(timetable: TimetableSchedule) {
  const configured = weekdays.filter((day) => timetable.days?.includes(day));
  return configured.length ? configured : weekPresets[timetable.includeSunday ? '7' : '6'];
}

export function overlappingTimeRow(rows: TimetableRow[], time: TimeRange, id?: string) {
  return rows.find((row) => row.id !== id && timesOverlap(row, time));
}

function timesOverlap(a: TimeRange, b: TimeRange) {
  return periodMinutes(a) > 0 && periodMinutes(b) > 0 && a.start < b.end && b.start < a.end;
}

export function timetableRows(timetable: TimetableSchedule) {
  return [...timetable.rows].sort((a, b) =>
    (a.position ?? Infinity) - (b.position ?? Infinity)
    || a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
}

export function moveTimeRow(schedule: TimetableSchedule, id: string, direction: -1 | 1) {
  const rows = timetableRows(schedule);
  const index = rows.findIndex((row) => row.id === id);
  const target = index + direction;
  if (index < 0 || !rows[target]) return schedule;
  [rows[index], rows[target]] = [rows[target], rows[index]];
  return { ...schedule, rows: rows.map((row, position) => ({ ...row, position })) };
}

export interface TimetableCell {
  rowId: string;
  day: Weekday;
}

export interface TimetableSlotEdit extends TimetableCell {
  slot: TimetableSlot | undefined;
}

function sameSlot(a: TimetableSlot | undefined, b: TimetableSlot | undefined) {
  return a === b || Boolean(a && b && a.subjectId === b.subjectId && a.label === b.label
    && a.activityLabel === b.activityLabel && a.topic === b.topic && a.kind === b.kind
    && a.priority === b.priority && a.notes === b.notes && a.color === b.color
    && a.syllabusSelection?.chapterId === b.syllabusSelection?.chapterId
    && a.syllabusSelection?.topicId === b.syllabusSelection?.topicId);
}

// Check every touched cell before applying any edits, including both ends of a swap.
export function editTimetableSlots(rows: TimetableRow[], baseline: TimetableRow[], edits: TimetableSlotEdit[]) {
  const currentById = new Map(rows.map((row) => [row.id, row]));
  const baselineById = new Map(baseline.map((row) => [row.id, row]));
  const editsByRow = new Map<string, TimetableSlotEdit[]>();
  for (const edit of edits) {
    const row = currentById.get(edit.rowId);
    const original = baselineById.get(edit.rowId);
    if (!row || !original || !sameSlot(row.slots[edit.day], original.slots[edit.day])) return rows;
    if (sameSlot(row.slots[edit.day], edit.slot)) continue;
    const rowEdits = editsByRow.get(row.id) ?? [];
    rowEdits.push(edit);
    editsByRow.set(row.id, rowEdits);
  }
  if (!editsByRow.size) return rows;
  return rows.map((row) => {
    const rowEdits = editsByRow.get(row.id);
    if (!rowEdits) return row;
    const slots = { ...row.slots };
    for (const { day, slot } of rowEdits) {
      if (slot) slots[day] = slot;
      else delete slots[day];
    }
    return { ...row, slots };
  });
}

const clockTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function timeMinutes(time: string) {
  if (!clockTime.test(time)) return Number.NaN;
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

type TimeRange = Pick<TimetableRow, 'start' | 'end'>;

export function formatTime(minutes: number) {
  const hours = String(Math.floor(minutes / 60)).padStart(2, '0');
  const remainder = String(minutes % 60).padStart(2, '0');
  return hours + ':' + remainder;
}

export function generateTimeRows({ start, end }: TimeRange, duration: number, gap: number): TimeRange[] {
  if (!clockTime.test(start) || !clockTime.test(end)) return [];
  if (!Number.isInteger(duration) || duration < 1 || !Number.isInteger(gap) || gap < 0) return [];

  const endAt = timeMinutes(end);
  const rows: TimeRange[] = [];
  for (let startsAt = timeMinutes(start); startsAt + duration <= endAt; startsAt += duration + gap) {
    rows.push({ start: formatTime(startsAt), end: formatTime(startsAt + duration) });
  }
  return rows;
}

export function availableTimeRows<T extends TimeRange>(generated: T[], existing: TimeRange[]): T[] {
  const accepted: T[] = [];
  for (const row of generated) {
    if (periodMinutes(row) > 0 && !existing.some((other) => timesOverlap(other, row))
      && !accepted.some((other) => timesOverlap(other, row))) accepted.push(row);
  }
  return accepted;
}

export function periodMinutes(row: Pick<TimetableRow, 'start' | 'end'>) {
  return timeMinutes(row.end) - timeMinutes(row.start);
}

export function slotLabel(slot: TimetableSlot, categories: SubjectCategory[]) {
  return categories.find(({ id }) => id === slot.subjectId)?.name ?? slot.label;
}

