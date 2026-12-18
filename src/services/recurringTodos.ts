import type { TodoItem, TodoRecurrence } from '@/types/scheduler';
import { isIsoCalendarDate } from '@/utils/dateUtils';

export const repeatWeekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function validRecurrence(rule?: TodoRecurrence) {
  if (!rule) return true;
  if (rule.kind === 'custom') return Array.isArray(rule.weekdays) && rule.weekdays.length > 0
    && rule.weekdays.every((day) => Number.isInteger(day) && day >= 0 && day <= 6);
  return ['daily', 'weekdays', 'weekly'].includes(rule.kind);
}

const weekday = (date: string) => new Date(date + 'T12:00:00').getDay();

function occurrence(series: TodoItem, date: string): TodoItem | undefined {
  const rule = series.recurrence;
  if (!rule || date < series.date) return;
  const day = weekday(date);
  if (rule.kind === 'weekdays' && (day === 0 || day === 6)) return;
  if (rule.kind === 'weekly' && day !== weekday(series.date)) return;
  if (rule.kind === 'custom' && !rule.weekdays.includes(day)) return;
  return { ...series, recurrence: undefined, seriesId: series.id, id: series.id + ':' + date, date, dueDate: date, completed: false };
}

export function visibleTodos(todos: TodoItem[], date: string, today: string) {
  const saved = todos.filter((item) => !item.recurrence && !item.skipped);
  if (date < today) return saved;
  const ids = new Set(todos.map(({ id }) => id));
  for (const series of todos) {
    const item = occurrence(series, date);
    if (item && !ids.has(item.id)) saved.push(item);
  }
  return saved;
}

export function resolveTodo(todos: TodoItem[], id: string, studentId: string, today: string) {
  const saved = todos.find((item) => item.id === id);
  if (saved) return saved.studentId === studentId && !saved.recurrence && !saved.skipped ? saved : undefined;
  const date = id.slice(-10);
  if (date < today || !isIsoCalendarDate(date)) return;
  const parent = todos.find((item) => item.id === id.slice(0, -11) && item.studentId === studentId);
  return parent && occurrence(parent, date);
}

export function saveTodo(todos: TodoItem[], item: TodoItem) {
  return todos.some(({ id }) => id === item.id)
    ? todos.map((entry) => entry.id === item.id ? item : entry)
    : [...todos, item];
}
