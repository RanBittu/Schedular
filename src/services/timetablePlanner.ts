import type { StudyDayItem, StudentProfile, SubjectCategory, TimetableOccurrence } from '@/types/scheduler';
import type { Weekday } from '@/types/timetable';
import { getDayName, isIsoCalendarDate } from '@/utils/dateUtils';
import { periodMinutes, slotLabel, timetableDays } from './timetable';
import { timetableFor, timetableKind, timetableModeFor } from './timetableModes';
import { getUseCase } from './workspaceModes';

const idPrefix = 'timetable:';
type PlannedSession = StudyDayItem & { timetable: TimetableOccurrence };

export function timetableOccurrenceId(studentId: string, { mode, date, rowId }: Pick<TimetableOccurrence, 'mode' | 'date' | 'rowId'>) {
  return idPrefix + date + ':' + JSON.stringify([studentId, mode, rowId]);
}

export function compareStudyDays(a: StudyDayItem, b: StudyDayItem, newestFirst = false) {
  return (newestFirst ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date))
    || (a.timetable?.start ?? '').localeCompare(b.timetable?.start ?? '');
}

function plannedSessions(student: StudentProfile, categories: SubjectCategory[], dates: Iterable<string>, today: string) {
  if (student.hiddenWorkspaceViews?.includes('timetable')) return [];
  if (student.plannerModes?.length && !student.plannerModes.includes('planner')) return [];
  const mode = timetableModeFor(getUseCase(student.useCase));
  const schedule = timetableFor(student.timetable, mode);
  const weekdays = timetableDays(schedule);
  const sessions: PlannedSession[] = [];
  for (const date of new Set(dates)) {
    if (date < today || !isIsoCalendarDate(date)) continue;
    const day = getDayName(date) as Weekday;
    if (!weekdays.includes(day)) continue;
    for (const row of schedule.rows) {
      const slot = row.slots[day];
      if (!slot || !(periodMinutes(row) > 0) || timetableKind(slot, mode) === 'Break') continue;
      const subject = slotLabel(slot, categories);
      const timetable = { mode, rowId: row.id, date, start: row.start, end: row.end };
      sessions.push({
        id: timetableOccurrenceId(student.id, timetable), studentId: student.id,
        date, day, subject, topic: slot.topic || slot.activityLabel || subject,
        notes: slot.notes, isTest: false, status: 'pending', source: 'timetable', timetable,
      });
    }
  }
  return sessions;
}

function applySavedSession(planned: PlannedSession, saved?: StudyDayItem): StudyDayItem | undefined {
  if (!saved?.timetable) return planned;
  if (saved.timetable.skipped) return;
  const overrides = saved.timetable.overrides ?? [];
  const date = overrides.includes('date') ? saved.date : planned.date;
  return {
    ...saved, date, day: getDayName(date),
    subject: overrides.includes('subject') ? saved.subject : planned.subject,
    topic: overrides.includes('topic') ? saved.topic : planned.topic,
    notes: overrides.includes('notes') ? saved.notes : planned.notes,
    timetable: { ...planned.timetable, overrides: saved.timetable.overrides },
  };
}

export function plannerSessions(
  student: StudentProfile, categories: SubjectCategory[], saved: StudyDayItem[], dates: string[], today: string,
) {
  const sessions = new Map(saved.map((day) => [day.id, day]));
  const selectedDates = new Set(dates);
  // Refresh saved overrides on their original dates, even if the occurrence was moved.
  const originalDates = saved.flatMap(({ timetable }) => timetable && !timetable.skipped ? [timetable.date] : []);
  for (const planned of plannedSessions(student, categories, [...dates, ...originalDates], today)) {
    if (!selectedDates.has(planned.date) && !sessions.has(planned.id)) continue;
    const session = applySavedSession(planned, sessions.get(planned.id));
    if (session) sessions.set(session.id, session);
  }
  return [...sessions.values()].filter((day) => !day.timetable?.skipped).sort((a, b) => compareStudyDays(a, b));
}

export function findPlannerSession(
  student: StudentProfile, categories: SubjectCategory[], saved: StudyDayItem | undefined, id: string, today: string,
) {
  if (saved?.timetable?.skipped) return;
  if (saved && !saved.timetable) return saved;
  if (!id.startsWith(idPrefix)) return;
  const date = id.slice(idPrefix.length, idPrefix.length + 10);
  const planned = plannedSessions(student, categories, [date], today).find((day) => day.id === id);
  return planned ? applySavedSession(planned, saved) : saved;
}
