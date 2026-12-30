import { visibleTodos } from '@/services/recurringTodos';
import { Archive, History, Moon, Sun, UserCog, UserPlus, UserRound, type LucideIcon } from 'lucide-react';
import type { useScheduler } from '@/store/SchedulerContext';
import { formatElapsed, sessionSeconds } from '@/services/focusTime';
import { slotLabel, timetableDays } from '@/services/timetable';
import { timetableFor, timetableModeFor, timetableModes } from '@/services/timetableModes';
import { isReviewUseCase, workspaceModes, getUseCase } from '@/services/workspaceModes';
import { formatDisplayDate, getDayName, toIsoDate } from '@/utils/dateUtils';
import type { ActiveView } from '@/types/scheduler';
import { getWorkspacePages } from './workspacePages';
import type { SearchRequest } from './searchNavigation';

type SearchCommand = 'quick-task' | 'quick-session' | 'quick-timer' | 'changes' | 'theme' | 'add-profile' | 'edit-profile' | 'planner-management' | 'archive' | 'weekly' | 'switch-profile';
export type SearchResult = {
  id: string;
  title: string;
  detail?: string;
  keywords?: string;
  group: string;
  icon: LucideIcon;
  destination: { view: ActiveView } | SearchRequest | { command: SearchCommand; id?: string };
};

type SearchWorkspace = Pick<ReturnType<typeof useScheduler>,
  'db' | 'activeStudent' | 'useCase' | 'plannerModes' | 'hasAcademicTracking' | 'workspaceLabels'
  | 'studentStudyDays' | 'studentTests' | 'studentAttendance' | 'studentFocusSessions' | 'categories'
  | 'isolated' | 'importLocalData' | 'today'>;

const pageKeywords: Record<ActiveView, string> = {
  dashboard: 'home overview progress calendar upcoming catch up',
  planner: 'daily study plan schedule lesson lecture sessions chapter',
  todos: 'todo to do tasks checklist errands',
  syllabus: 'chapters topics curriculum checklist completion study readiness revision',
  timetable: 'weekly timetable schedule builder routine time slots',
  focus: 'timer stopwatch pomodoro deep work',
  attendance: 'attendance check in habit work log present absent',
  tests: 'test tracker assessment results exams scores deadlines reviews milestones',
  settings: 'preferences configuration account',
  guide: 'help documentation how to instructions tutorial manual',
};

const dateKeywords = (date: string) => [date, getDayName(date), formatDisplayDate(date)].join(' ');

export function buildWorkspaceSearch(workspace: SearchWorkspace, isDark: boolean, signedIn: boolean) {
  const {
    db, activeStudent, useCase, plannerModes, hasAcademicTracking, workspaceLabels: labels,
    studentStudyDays, studentTests, studentAttendance, studentFocusSessions, categories, isolated, importLocalData, today,
  } = workspace;
  const pages = getWorkspacePages(useCase, plannerModes, hasAcademicTracking, activeStudent.hiddenWorkspaceViews);
  const pageMap = new Map(pages.map((page) => [page.id, page]));
  const results: SearchResult[] = pages.map(({ id, label, icon }) => ({
    id: 'page:' + id, title: label, group: 'Page', icon, keywords: pageKeywords[id], destination: { view: id },
  }));

  const add = (view: ActiveView, id: string, title: string, group: string, destination: SearchRequest,
    detail?: string, keywords?: string) => {
    const page = pageMap.get(view);
    if (!page) return;
    results.push({ id: view + ':' + id, title, group, destination, detail: detail ?? page.label, keywords, icon: page.icon });
  };

  const section = (view: ActiveView, id: string, title: string, keywords?: string, academic?: boolean) =>
    add(view, id + ':' + title, title, 'Menu', { view, kind: 'section', id, academic }, undefined, keywords);

  const command = (command: SearchCommand, title: string, icon: LucideIcon, keywords?: string, detail?: string, id?: string) =>
    results.push({ id: id ? command + ':' + id : command, title,
      group: command === 'switch-profile' ? 'Profile' : command === 'archive' ? 'Archived planner' : 'Menu',
      destination: { command, id }, icon, keywords, detail });

  command('changes', 'App Changes Log', History, 'changelog release notes updates GitHub');
  command('theme', isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode', isDark ? Sun : Moon, 'theme appearance palette');
  command('edit-profile', 'Edit Profile & Planner', UserCog, 'profile details avatar');
  command('planner-management', 'Planner Management', Archive, 'create new planner reset progress archived planners reactivate');
  for (const archive of activeStudent.archivedPlanners ?? []) {
    command('archive', archive.name, Archive, 'archived planner ' + archive.archivedAt, 'Planner Management', archive.id);
  }
  command('add-profile', 'Add Profile', UserPlus, 'create new workspace student');
  const plannerPage = pageMap.get('planner');
  if (plannerPage) command('weekly', 'Weekly Planner', plannerPage.icon, 'week calendar schedule');
  for (const profile of db.students) {
    command('switch-profile', profile.name, UserRound, 'switch profile ' + workspaceModes[getUseCase(profile.useCase)].label,
      profile.id === activeStudent.id ? 'Active profile' : workspaceModes[getUseCase(profile.useCase)].short, profile.id);
  }

  const quickActions = [
    { view: 'todos', command: 'quick-task', title: 'Add task', keywords: 'new to do todo quick add' },
    { view: 'planner', command: 'quick-session', title: 'Add session', keywords: 'new study day lesson schedule quick add' },
    { view: 'focus', command: 'quick-timer', title: 'Open Focus Timer', keywords: 'timer focus pomodoro stopwatch' },
  ] as const;
  for (const action of [...quickActions].reverse()) {
    const page = pageMap.get(action.view);
    if (page) results.unshift({ ...action, id: action.command, group: 'Quick action', icon: page.icon, destination: { command: action.command } });
  }
  if (plannerPage) section('dashboard', 'dashboard-calendar', 'Weekly calendar', 'week schedule add session');
  section('focus', 'focus-setup', 'Session setup', 'timer stopwatch focus duration');
  add('focus', 'log', 'Study Log', 'Menu', { view: 'focus', kind: 'log' }, undefined, 'focus history logged sessions');
  section('attendance', 'attendance-check-in', useCase === 'study' ? 'Mark Today Present' : 'Check in Today', 'attendance clock in');
  section('attendance', 'attendance-log', useCase === 'study' ? 'Log attendance' : 'Log a check-in', 'mark present absent holiday date');
  section('attendance', 'attendance-history', useCase === 'study' ? 'Attendance history' : 'Check-in history');
  section('attendance', 'attendance-statistics-heading', useCase === 'study' ? 'Attendance statistics' : 'Check-in statistics', 'weekly monthly totals');

  const reviewMode = isReviewUseCase(useCase);
  if (reviewMode) {
    section('tests', 'review-add', useCase === 'work' ? 'Add a deadline or review' : 'Add a milestone');
    if (hasAcademicTracking) add('tests', 'scorecard', 'Academic scorecard', 'Menu',
      { view: 'tests', kind: 'scorecard' }, undefined, 'test tracker assessment grades');
  }
  if (!reviewMode || hasAcademicTracking) {
    add('tests', 'add', 'Add Manual Test', 'Menu', { view: 'tests', kind: 'add' }, 'Test Tracker', 'log test score marks mock exam');
    add('tests', 'export', 'Export Report', 'Menu', { view: 'tests', kind: 'export' }, 'Test Tracker',
      'download report Excel xlsx assessment marks');
  }

  section('settings', 'workspace-profile', 'Workspace & profile', 'workspace type account profile class exam');
  section('settings', 'workspace-categories', 'Manage ' + labels.categories.toLowerCase(), 'subjects projects categories add edit color');
  section('settings', 'workspace-features', 'Workspace features', 'enable disable hide tools daily planner to do timetable syllabus focus timer attendance tests');
  section('settings', 'planner-preferences', 'Preferences', 'appearance theme dark light default focus duration ringtone mute sound strict grace pause accountability lock task rollover target test score pomodoro cycle breaks browser notifications');
  section('settings', 'account-sync', 'Account & sync', 'cloud status');
  section('settings', 'account-exports', 'Backups & exports', 'export import workspace JSON backup calendar ics');
  if (signedIn) section('settings', 'account-sync-now', 'Sync now', 'retry cloud sync');
  if (signedIn || isolated) section('settings', 'account-sign-out', 'Sign out', 'log out exit');
  if (signedIn) section('settings', 'account-deletion', 'Delete Account', 'danger zone permanently remove');
  if (signedIn && importLocalData) section('settings', 'account-import', 'Import local planner');
  if (!signedIn && !isolated) section('settings', 'account-reset', 'Reset local workspace');

  const mode = timetableModeFor(useCase);
  const timetable = timetableFor(activeStudent.timetable, mode);
  const days = timetableDays(timetable);
  const customPresets = Object.entries(timetable.customPresets ?? {});
  section('timetable', 'timetable-week', 'Week setup', 'edit weekdays planning period academic session');
  section('timetable', 'timetable-presets', 'Timetable presets', 'template choose reapply');
  section('timetable', 'timetable-generator', 'Generate time slots', 'start end length gap');
  if (pageMap.has('syllabus')) section('dashboard', 'syllabus-readiness', 'Syllabus Readiness', 'lowest chapter completion progress');
  section('timetable', 'timetable-export', 'Download timetable', 'export pdf excel xlsx csv');
  add('timetable', 'add-row', 'Add time row', 'Menu', { view: 'timetable', kind: 'add-row' });
  if (timetable.rows.length) {
    section('timetable', 'timetable-statistics', 'Timetable statistics', 'allocated hours weekly daily');
    section('timetable', 'timetable-schedule', 'Weekly schedule', 'clear timetable edit rows');
    add('timetable', 'save-preset', 'Save as preset', 'Menu', { view: 'timetable', kind: 'save-preset' });
    if (days.length > 1 && timetable.rows.some(({ slots }) => days.some((day) => slots[day]))) {
      add('timetable', 'duplicate', 'Duplicate day', 'Menu', { view: 'timetable', kind: 'duplicate' }, undefined, 'copy schedule');
    }
  }
  if (customPresets.length) add('timetable', 'manage-presets', 'Manage presets', 'Menu',
    { view: 'timetable', kind: 'manage-presets' }, undefined, 'rename update remove custom preset');
  for (const { id, label } of timetableModes[mode].presets) {
    add('timetable', 'preset:' + id, label, 'Timetable preset', { view: 'timetable', kind: 'section', id: 'timetable-presets' });
  }
  for (const [id, { label }] of customPresets) {
    add('timetable', 'preset:' + id, label, 'Timetable preset', { view: 'timetable', kind: 'preset', id });
  }
  for (const row of timetable.rows) {
    for (const day of days) {
      const slot = row.slots[day];
      if (!slot) continue;
      const category = slotLabel(slot, categories);
      add('timetable', 'slot:' + row.id + ':' + day, slot.topic || slot.activityLabel || category, 'Timetable slot',
        { view: 'timetable', kind: 'slot', id: row.id, day }, [category, day, row.start + '–' + row.end].join(' · '),
        [slot.activityLabel, slot.kind, slot.priority, slot.notes].join(' '));
    }
  }

  for (const day of [...studentStudyDays].reverse()) {
    add('planner', 'session:' + day.id, day.topic || day.subject, 'Planner session',
      { view: 'planner', kind: 'record', id: day.id, date: day.date },
      [day.subject, formatDisplayDate(day.date)].filter(Boolean).join(' · '),
      [dateKeywords(day.date), day.notes, day.status, day.timetable?.start, day.timetable?.end].join(' '));
  }
  if (pageMap.has('todos')) for (const task of visibleTodos(db.todos ?? [], today, today)) {
    if (task.studentId !== activeStudent.id) continue;
    add('todos', 'task:' + task.id, task.title, 'To-do',
      { view: 'todos', kind: 'record', id: task.id, date: task.date },
      [task.subject, formatDisplayDate(task.date)].filter(Boolean).join(' · '),
      [dateKeywords(task.date), task.dueDate, task.priority, task.completed ? 'completed' : 'remaining pending'].join(' '));
  }
  for (const test of [...studentTests].reverse()) {
    const academic = test.kind !== 'review';
    if (academic ? reviewMode && !hasAcademicTracking : !reviewMode) continue;
    add('tests', 'test:' + test.id, test.title, academic ? 'Test' : labels.review,
      { view: 'tests', kind: 'record', id: test.id, date: test.date, academic },
      [test.subject, formatDisplayDate(test.date)].filter(Boolean).join(' · '),
      [dateKeywords(test.date), test.notes, test.status.replace('_', ' '), test.marksObtained, test.maxMarks].join(' '));
  }
  for (const record of [...studentAttendance].reverse()) {
    const status = record.status === 'present' ? labels.present : record.status === 'absent' ? labels.absent : 'Holiday';
    add('attendance', 'check-in:' + record.id, status + ' · ' + formatDisplayDate(record.date), useCase === 'study' ? 'Attendance' : 'Check-in',
      { view: 'attendance', kind: 'record', id: record.id },
      record.notes || labels.attendance, dateKeywords(record.date) + ' ' + record.status);
  }
  for (const session of [...studentFocusSessions].reverse()) {
    const date = toIsoDate(new Date(session.completedAt));
    const modeLabel = session.mode === 'stopwatch' ? 'Stopwatch' : 'Timer';
    const lockLabel = session.interrupted ? 'Interrupted' : session.focusLockMode === 'strict' ? 'Strict Lock' : session.focusLockMode === 'accountability' ? 'Focus Lock' : '';
    add('focus', 'session:' + session.id, session.subject || 'Uncategorized', 'Focus session',
      { view: 'focus', kind: 'log', id: session.id },
      [modeLabel, lockLabel, formatElapsed(sessionSeconds(session)), formatDisplayDate(date)].filter(Boolean).join(' · '), dateKeywords(date));
  }
  for (const category of categories) {
    add('settings', 'category:' + category.id, category.name, labels.category,
      { view: 'settings', kind: 'section', id: 'category-' + category.id }, labels.categories, category.code);
  }

  return results;
}

const normalize = (value: string) => value.toLowerCase().normalize('NFKD')
  .replace(/(\p{Script=Latin})\p{M}+/gu, '$1').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

export function searchWorkspace(results: SearchResult[], query: string) {
  const phrase = normalize(query);
  if (!phrase) return query.trim() ? [] : results.filter(({ group }) => group === 'Quick action' || group === 'Page');
  const words = phrase.split(' ');
  return results.flatMap((result) => {
    const title = normalize(result.title);
    const details = normalize([result.detail, result.group, result.keywords].join(' '));
    const haystack = title + ' ' + details;
    if (!words.every((word) => haystack.includes(word))) return [];
    const score = title === phrase ? 4 : title.startsWith(phrase) ? 3 : title.includes(phrase) ? 2
      : words.every((word) => title.includes(word)) ? 1 : 0;
    return [{ result, score }];
  }).sort((a, b) => b.score - a.score).map(({ result }) => result);
}
