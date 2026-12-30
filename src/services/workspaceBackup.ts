import type { SchedulerDatabase } from '@/types/scheduler';
import { isIsoCalendarDate } from '@/utils/dateUtils';
import { validGrace } from './pwaFocusLock';
import { validRecurrence } from './recurringTodos';
import { maxProfilesPerAccount, workspaceSettings } from './workspaceDefaults';

type RecordValue = Record<string, unknown>;
type Validator = (value: unknown) => boolean;
const invalidBackup = 'Choose a valid Scheduler.ai workspace backup (JSON).';
const record = (value: unknown): value is RecordValue =>
  Boolean(value && typeof value === 'object' && !Array.isArray(value));
const string: Validator = (value) => typeof value === 'string';
const bool: Validator = (value) => typeof value === 'boolean';
const number: Validator = (value) => typeof value === 'number' && Number.isFinite(value);
const date: Validator = (value) => typeof value === 'string' && isIsoCalendarDate(value);
const id: Validator = (value) => typeof value === 'string' && !!value && !['__proto__', 'constructor', 'prototype'].includes(value);
const optional = (validator: Validator): Validator => (value) => value === undefined || validator(value);
const nullable = (validator: Validator): Validator => (value) => value === null || validator(value);
const oneOf = (...choices: string[]): Validator => (value) => typeof value === 'string' && choices.includes(value);
const list = (validator: Validator): Validator => (value) => Array.isArray(value) && value.every(validator);
const dictionary = (validator: Validator): Validator =>
  (value) => record(value) && Object.entries(value).every(([key, entry]) => id(key) && validator(entry));
const shape = (fields: Record<string, Validator>): Validator => (value) =>
  record(value) && Object.entries(fields).every(([key, valid]) => valid(value[key]));
const entries = (validator: Validator): Validator => (value) =>
  Array.isArray(value) && value.every((entry) => record(entry) && id(entry.id) && validator(entry))
  && new Set(value.map((entry) => entry.id)).size === value.length;

const weekdays = list(oneOf('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'));
const modes = list(oneOf('planner', 'todos'));
const useCase = oneOf('study', 'work', 'personal', 'custom');
const priority = oneOf('High', 'Medium', 'Low');
const syllabusLink = shape({ chapterId: id, topicId: optional(id) });
const revisionLink = shape({ planId: id, chapterId: id });
const dayStatus = oneOf('pending', 'completed', 'incomplete', 'holiday');
const days = entries(shape({ studentId: id, date, day: string, subject: string, topic: string, isTest: bool, status: dayStatus,
  notes: optional(string), source: oneOf('pdf', 'manual', 'seed', 'timetable'), catchUpCompleted: optional(bool),
  syllabusLink: optional(syllabusLink), revisionTarget: optional(revisionLink),
  timetable: optional(shape({ date, mode: oneOf('study', 'work', 'personal'), rowId: id, start: string, end: string,
    skipped: optional(bool), overrides: optional(list(oneOf('subject', 'topic', 'date', 'notes'))) })),
}));
const attendance = entries(shape({ studentId: id, date, status: oneOf('present', 'absent', 'holiday'), notes: optional(string) }));
const tests = entries(shape({ studentId: id, date, subject: string, title: string,
  status: oneOf('pending', 'graded', 'not_conducted', 'missed', 'holiday'),
  source: oneOf('manual', 'pdf'), marksObtained: nullable(number), maxMarks: nullable(number),
  studyDayId: optional(id), revisionPlanId: optional(id), syllabusChapterIds: optional(list(id)),
  notes: optional(string), kind: optional(oneOf('review')), priority: optional(priority), gradedAt: optional(string),
}));
const rows = entries(shape({ position: optional(number), start: string, end: string, slots: dictionary(shape({
  label: optional(string), activityLabel: optional(string), topic: optional(string), notes: optional(string), color: optional(string),
  kind: optional(string), subjectId: optional(id), priority: optional(priority), syllabusSelection: optional(syllabusLink),
})) }));
const schedule = shape({ rows, days: optional(weekdays), academicSession: optional(string), includeSunday: optional(bool),
  presetId: optional(string), customPresets: optional(dictionary(shape({ label: string, days: weekdays, rows }))),
});
const profiles = entries(shape({ name: string, initials: string, avatarBg: string, email: string, grade: string,
  targetAttendance: number, targetScore: optional(number), targetExam: optional(string), plannerName: optional(string),
  avatar: optional(nullable(string)), useCase: optional(useCase), categoryModes: optional(list(useCase)), plannerModes: optional(modes),
  hiddenWorkspaceViews: optional(list(string)), mobileShortcuts: optional(list(string)), batch: optional(string), school: optional(string),
  class10HindiCourse: optional(oneOf('a', 'b')), class10EnglishCourse: optional(oneOf('language-literature', 'communicative')),
  presetSubjectSelections: optional(dictionary(list(string))),
  timetable: optional((value) => schedule(value) && record(value)
    && optional(shape({ work: optional(schedule), personal: optional(schedule) }))(value.workspaceSchedules)),
  syllabus: optional(shape({ revisionThreshold: number, presetId: optional(string),
    chapters: entries(shape({ subject: string, number: string, title: string, section: optional(string), completed: bool,
      stage: oneOf('not-started', 'in-progress', 'completed', 'needs-revision'), revisions: number, presetId: optional(string),
      topics: entries(shape({ title: string, completed: bool })),
    })),
  })),
  archivedPlanners: optional(entries(shape({ name: string, archivedAt: string, modes: optional(modes),
    studyDaysCount: number, testsCount: number,
    snapshot: optional(shape({ studyDays: days, attendanceRecords: attendance, tests })),
  }))),
}));
const recurrence: Validator = (value) => {
  if (!record(value)) return false;
  if (value.kind === 'custom') return Array.isArray(value.weekdays) && validRecurrence({ kind: 'custom', weekdays: value.weekdays });
  return oneOf('daily', 'weekdays', 'weekly')(value.kind);
};
const settings = shape({
  pomodoroMinutes: number, deepWorkMinutes: number, pomodoroSeconds: optional(number), focusRingtoneSeconds: optional(number),
  todoRollover: optional(bool), pomodoroCycle: optional(bool), browserNotifications: optional(bool),
  shortBreakMinutes: optional(number), longBreakMinutes: optional(number), sessionsPerLongBreak: optional(number),
  focusMuted: optional(bool), focusGraceSeconds: optional(validGrace), focusNoPause: optional(bool),
  focusLockDefaultEnabled: optional(bool), focusLockDefaultMode: optional(oneOf('accountability', 'strict')),
});
const workspace = shape({
  students: profiles, activeStudentId: id, theme: optional(oneOf('light', 'dark')), studyDays: days, attendanceRecords: attendance, tests, settings,
  todos: optional(entries(shape({ studentId: id, title: string, subject: string, priority, date, dueDate: date, completed: bool,
    recurrence: optional(recurrence), seriesId: optional(id), skipped: optional(bool),
    syllabusLink: optional(syllabusLink), revisionTarget: optional(revisionLink),
  }))),
  focusSessions: optional(entries(shape({ studentId: id, subject: string, mode: optional(oneOf('timer', 'stopwatch')),
    completedAt: (value) => typeof value === 'string' && Number.isFinite(Date.parse(value)), durationMinutes: number,
    durationSeconds: optional(number), note: optional(string), syllabusChapterId: optional(id), revisionLink: optional(revisionLink),
    focusLockMode: optional(oneOf('accountability', 'strict')),
    avoidedDistractions: optional(list(string)),
    distractionCount: optional(number),
    awaySeconds: optional(number),
    interrupted: optional(bool),
  }))),
  revisionPlans: optional(entries(shape({ studentId: id, name: string, category: string, scope: oneOf('full', 'selective'),
    startDate: date, endDate: date, subjectExamDates: dictionary(date), archived: bool,
  }))),
  revisionItems: optional(entries(shape({ planId: id, parentId: optional(id), subject: string, title: string,
    sourceKey: string, position: number, selected: bool, targetDate: optional(date),
    r1: optional(bool), r2: optional(bool), r3: optional(bool), confidence: optional(oneOf('review', 'moderate', 'ready')),
  }))),
  userSubjects: optional(dictionary(entries(shape({ name: string, color: string, active: bool, code: optional(string),
    language: optional(bool), defaultFor: optional(useCase),
  })))),
});

export function serializeWorkspace(db: SchedulerDatabase) {
  return JSON.stringify({ format: 'scheduler-workspace', version: 1, workspace: db }, null, 2);
}

export function parseWorkspaceBackup(raw: string): SchedulerDatabase {
  let backup: unknown;
  try {
    backup = JSON.parse(raw, (key, value: unknown) => {
      if (['__proto__', 'prototype', 'constructor'].includes(key)) throw new Error(invalidBackup);
      return value;
    });
  } catch { throw new Error(invalidBackup); }
  if (!record(backup) || backup.format !== 'scheduler-workspace' || backup.version !== 1 || !workspace(backup.workspace)) {
    throw new Error(invalidBackup);
  }
  const db = backup.workspace as SchedulerDatabase;
  const studentIds = new Set(db.students.map(({ id }) => id));
  const planIds = new Set(db.revisionPlans?.map(({ id }) => id));
  if (!studentIds.has(db.activeStudentId) || db.students.length > maxProfilesPerAccount
    || [...db.studyDays, ...db.attendanceRecords, ...db.tests, ...(db.todos ?? []), ...(db.focusSessions ?? []),
      ...(db.revisionPlans ?? [])].some(({ studentId }) => !studentIds.has(studentId))
    || db.revisionItems?.some(({ planId }) => !planIds.has(planId))) throw new Error(invalidBackup);
  return { ...db, settings: workspaceSettings(db.settings) };
}
