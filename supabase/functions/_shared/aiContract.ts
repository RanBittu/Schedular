// The same bounded decoders check both provider output and browser responses.
type Field<T> = { schema: Record<string, unknown>; parse: (value: unknown) => T };
function invalid(): never { throw new Error('Invalid AI response. Try a smaller or clearer input.'); }

function string(max = 200, optional = false, valid?: (s: string) => boolean): Field<string> {
  return { schema: { type: 'string', maxLength: max }, parse(value) {
    if (typeof value !== 'string' || /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\u202A-\u202E\u2066-\u2069]/.test(value) || value.length > max || (!optional && !value.trim())
      || (valid && !valid(value))) invalid();
    return value.trim();
  } };
}
function choice<const T extends string[]>(...options: T): Field<T[number]> {
  return { schema: { type: 'string', enum: options }, parse(value) {
    if (typeof value !== 'string' || !options.includes(value)) invalid();
    return value;
  } };
}
function list<T>(item: Field<T>, maxItems = 100): Field<T[]> {
  return { schema: { type: 'array', items: item.schema, maxItems }, parse(value) {
    if (!Array.isArray(value) || value.length > maxItems) invalid();
    return value.map(item.parse);
  } };
}
function object<T extends Record<string, Field<unknown>>>(fields: T): Field<{ [K in keyof T]: ReturnType<T[K]['parse']> }> {
  const entries = Object.entries(fields);
  return { schema: { type: 'object', additionalProperties: false, required: Object.keys(fields),
    properties: Object.fromEntries(entries.map(([key, field]) => [key, field.schema])) }, parse(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)
      || Object.keys(value).some(key => !Object.prototype.hasOwnProperty.call(fields, key))) invalid();
    return Object.fromEntries(entries.map(([key, field]) => [key, field.parse((value as Record<string, unknown>)[key])])) as
      { [K in keyof T]: ReturnType<T[K]['parse']> };
  } };
}
const date = string(10, false, s => /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s))
  && new Date(s).toISOString().slice(0, 10) === s);
const time = string(5, false, s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s));
const day = choice('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday');
const subject = string(100);
const priority = choice('High','Medium','Low');
const drafts = object({
  sessions: list(object({ date, subject, topic: string() })),
  todos: list(object({ dueDate: date, subject, title: string(), priority })),
  tests: list(object({ date, subject, title: string(), priority })),
});
const timetable = object({ days: list(day, 7), rows: list(object({ start: time, end: time,
  slots: list(object({ day, label: subject, topic: string(200, true) }), 7) })) });
const syllabus = object({ chapters: list(object({ subject, section: string(200, true), number: string(50, true),
  title: string(300), topics: list(string(300)) }), 1000) });
export const outputs = {
  'quick-add': drafts, dump: drafts, brief: object({ summary: string(700), focus: string(220) }),
  syllabus: { ...syllabus, parse(raw: unknown) {
    if (raw && typeof raw === 'object' && 'chapters' in raw && Array.isArray(raw.chapters)) {
      raw = { ...raw, chapters: raw.chapters.map(entry => ({ section: '', number: '', ...entry })) };
    }
    return syllabus.parse(raw);
  } },
  timetable: { ...timetable, parse(raw: unknown) {
    const result = timetable.parse(raw);
    if (new Set(result.days).size !== result.days.length || result.rows.some(row =>
      row.start >= row.end || new Set(row.slots.map(slot => slot.day)).size !== row.slots.length
      || row.slots.some(slot => !result.days.includes(slot.day)))) invalid();
    return result;
  } },
};
export type Purpose = keyof typeof outputs;
export type Result<P extends Purpose> = ReturnType<typeof outputs[P]['parse']>;
const context = { today: date, mode: choice('study','work','personal','custom'),
  destinations: list(choice('sessions','todos','tests'), 3) };
export const draftInput = object({ ...context, categories: list(subject, 80), text: string(12000) });
const count: Field<number> = { schema: { type: 'integer' }, parse(value) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : invalid();
} };
export const briefInput = object({ ...context, tone: choice('morning','evening'),
  sessionsToday: count, sessionsDone: count, overdueSessions: count, tasksToday: count,
  tasksDone: count, overdueTasks: count, highPriorityOpen: count,
  upcomingTasks: list(date, 5), upcomingTests: list(date, 5) });
export function redact(value: string) {
  return value.replace(/[^\s@]{1,128}@[^\s@]+|https?:\/\/\S+|\b[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}\b|\b\d{7,}\b/gi, '[redacted]');
}
