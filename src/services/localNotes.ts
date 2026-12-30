import type { AiDraft } from './schedulerAi';
import { isIsoCalendarDate, shiftIsoDate } from '@/utils/dateUtils';
import { plainText } from '@/utils/plainText';

const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const datePattern = /\b(?:\d{4}-\d\d-\d\d|day after tomorrow|tomorrow|today|tonight|(?:this )?weekend|(?:next |this )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/i;

function noteDate(line: string, today: string) {
  const match = line.match(datePattern)?.[0].toLowerCase();
  if (!match) return '';
  if (match.includes('-')) return isIsoCalendarDate(match) ? match : '';
  if (match === 'today' || match === 'tonight') return today;
  if (match.endsWith('tomorrow')) return shiftIsoDate(today, match === 'tomorrow' ? 1 : 2);
  const target = match.endsWith('weekend') ? 0 : weekdays.indexOf(match.replace(/^(next|this) /, ''));
  const offset = (target - new Date(today + 'T12:00:00').getDay() + 7) % 7;
  return shiftIsoDate(today, offset || (match.startsWith('next ') ? 7 : 0));
}

// Conservative, on-device fallback. Keep the original wording when dates or intent need review.
export function localNotes(text: string, today: string, categories: string[], enabled: AiDraft['kind'][]) {
  const rows: AiDraft[] = [];
  const names = [...categories].sort((a, b) => b.length - a.length);
  const canonical = (value: string) => value.toLowerCase().replace(/\bmaths?\b/g, 'mathematics');
  let heading = '';
  let exam: AiDraft | undefined;
  const add = (kind: AiDraft['kind'], title: string, subject: string, date: string) => {
    const priority = /\b(urgent|high[ -]priority)\b/i.test(title) ? 'High'
      : /\blow[ -]priority\b/i.test(title) ? 'Low' : 'Medium';
    const row: AiDraft = { kind, title: title.slice(0, 200), subject, date, priority, selected: !!date };
    if (kind === 'tests') exam = row;
    if (enabled.includes(kind) && rows.length < 100) rows.push(row);
  };
  for (const raw of text.split(/\n/)) {
    const line = plainText(raw).replace(/^[^\p{L}\p{N}]+/u, '');
    if (!line) continue;
    const header = line.replace(/:$/, '');
    const category = names.find(name => canonical(name) === canonical(header));
    if (category || /^(other )?reminders$/i.test(header) || (line.endsWith(':') && line.length <= 100)) {
      heading = category || (/reminders$/i.test(header) ? '' : header);
      exam = undefined;
      continue;
    }
    for (const part of line.split(/[.!?;]+\s+|\s+and\s+(?=(?:revise|practi[cs]e|study|submit|complete|finish|read|prepare|buy)\b)/i)) {
      const title = part.trim().replace(/[.!?]+$/, '').replace(/^(?:also,? |please )/i, '');
      if (!title || /\b(cancelled|canceled|ignore|postponed|do not|don't)\b/i.test(title)) continue;
      if (/^this is a (low|medium|high)[ -]priority/i.test(title)) {
        const previous = rows[rows.length - 1];
        if (previous) previous.priority = /low/i.test(title) ? 'Low' : /high/i.test(title) ? 'High' : 'Medium';
        continue;
      }
      const revision = title.match(/\b(one|two|three|four|five|[1-7]) (?:revision|study|practice) sessions? before (?:the )?(?:test|exam|quiz)\b/i);
      if (exam?.date && revision) {
        const count = Number(revision[1]) || ['one', 'two', 'three', 'four', 'five'].indexOf(revision[1].toLowerCase()) + 1;
        for (let n = 1; n <= count; n++) {
          const date = shiftIsoDate(exam.date, n - count - 1);
          add('sessions', 'Revision ' + n + ' · ' + exam.title, exam.subject, date >= today ? date : '');
        }
        continue;
      }
      const date = noteDate(title, today);
      const session = /^(revise|practi[cs]e|study|read|review|attend|meet|work on)\b/i.test(title) || /\b(session|meeting|lecture)\b/i.test(title);
      const task = /\b(submit|submitted|complete|finish|prepare|buy|send|due|assignment|remind|pay)\b/i.test(title);
      const test = /\b(test|exam|quiz|milestone|deadline)\b/i.test(title);
      if (!date && !session && !task && !test) continue;
      const subject = heading || names.find(name => canonical(title).includes(canonical(name))) || 'General';
      const kind = session ? 'sessions' : test && !task ? 'tests' : 'todos';
      if (enabled.includes(kind)) add(kind, title, subject, date);
      else if (date && enabled.includes('sessions')) add('sessions', title, subject, date);
    }
  }
  return rows;
}

// Compare actions rather than dates: a model can repeat one instruction under
// multiple tools and invent a different date for each copy.
function actionWords(title: string) {
  return new Set(title.toLowerCase().replace(/\bpractise\b/g, 'practice')
    .replace(/\b(revise|revision)\b/g, 'revision')
    .match(/[\p{L}\p{N}]+/gu)?.filter(word =>
      !/^(the|a|an|and|on|at|for|by|of|to|from|session|sessions|next|this|today|tomorrow|am|pm)$/.test(word)));
}

export function conflictingNotes(ai: AiDraft[], local: AiDraft[]) {
  const dated = local.filter(item => item.date);
  if (!dated.length) return false;
  const sources = dated.map(item => ({ item, words: actionWords(item.title) }));
  const matched = new Set<AiDraft>();
  let wrongDates = 0;
  let repeats = 0;
  for (const row of ai) {
    const words = [...actionWords(row.title)];
    if (!words.length) continue;
    const candidates = sources.filter(source => words.every(word => source.words.has(word)));
    if (!candidates.length) continue;
    // Prefer a distinct source occurrence, including explicitly repeated revision blocks.
    const unused = candidates.filter(source => !matched.has(source.item));
    if (!unused.length) {
      if (words.length >= 2) repeats++;
      continue;
    }
    const source = unused.find(({ item }) => item.date === row.date)
      ?? unused.find(({ item }) => item.kind === row.kind) ?? unused[0];
    matched.add(source.item);
    if (source.item.date !== row.date && candidates.length === 1) wrongDates++;
  }
  // A sparse local parse shouldn't replace a more complete AI result.
  return matched.size >= Math.ceil(ai.length / 2) && (repeats > 0 || wrongDates >= 2);
}
