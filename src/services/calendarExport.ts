import type { StudyDayItem, TestRecord } from '@/types/scheduler';
import { isIsoCalendarDate, shiftIsoDate } from '@/utils/dateUtils';

export const calendarTimetableDays = 90;
const encoder = new TextEncoder();

function escapeText(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/[;,]/g, '\\$&')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
}

function fold(line: string) {
  const lines = [''];
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      lines.push(' ');
      bytes = 1;
    }
    lines[lines.length - 1] += char;
    bytes += size;
  }
  return lines.join('\r\n');
}

const utc = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');
const compactDate = (date: string) => date.replace(/-/g, '');

export function createCalendar(sessions: StudyDayItem[], tests: TestRecord[], today: string, now = new Date()) {
  const upcomingTests = tests.filter((test) => test.status === 'pending' && test.date >= today && isIsoCalendarDate(test.date));
  const upcomingSessions = sessions.filter((day) => day.date >= today && isIsoCalendarDate(day.date) && !day.timetable?.skipped
    && day.status !== 'completed' && day.status !== 'holiday');
  const sessionsById = new Map(upcomingSessions.map((session) => [session.id, session]));
  const testsBySession = new Map<string, TestRecord>();
  for (const test of upcomingTests) {
    if (!test.studyDayId) continue;
    const session = sessionsById.get(test.studyDayId);
    if (session?.isTest && session.date === test.date && !testsBySession.has(session.id)) testsBySession.set(session.id, test);
  }
  const mergedTestIds = new Set([...testsBySession.values()].map(({ id }) => id));
  const events = [
    ...upcomingTests.filter(({ id }) => !mergedTestIds.has(id))
      .map((test) => ({ ...test, identity: 'test-' + test.id, summary: test.title })),
    ...upcomingSessions.map((day) => {
      const test = testsBySession.get(day.id);
      return { ...day, identity: 'session-' + day.id, summary: test?.title ?? day.topic,
        notes: [...new Set([test?.notes, day.notes, test && test.title !== day.topic ? day.topic : undefined])].filter(Boolean).join('\n') };
    }),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const stamp = utc(now);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Scheduler//Workspace Calendar//EN', 'CALSCALE:GREGORIAN'];
  for (const event of events) {
    const timetable = 'timetable' in event ? event.timetable : undefined;
    const date = compactDate(event.date);
    const time = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
    const timed = timetable && time(timetable.start) && time(timetable.end) && timetable.start < timetable.end;
    const start = timed ? date + 'T' + timetable.start.replace(':', '') + '00' : date;
    const end = timed ? date + 'T' + timetable.end.replace(':', '') + '00' : compactDate(shiftIsoDate(event.date, 1));
    const type = timed ? '' : ';VALUE=DATE';
    lines.push('BEGIN:VEVENT', 'UID:' + encodeURIComponent(event.identity) + '@scheduler',
      'DTSTAMP:' + stamp, 'DTSTART' + type + ':' + start, 'DTEND' + type + ':' + end,
      'SUMMARY:' + escapeText(event.summary));
    const description = [event.subject, event.notes].filter(Boolean).join('\n');
    if (description) lines.push('DESCRIPTION:' + escapeText(description));
    lines.push('END:VEVENT');
  }
  return lines.map(fold).join('\r\n') + '\r\n';
}
