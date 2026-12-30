import type { AiDraft } from '@/services/schedulerAi';
import { checkpointKey, saveCheckpoint } from '@/services/focusRecovery';
import { useAccount } from './AccountContext';
import type { CloudSyncState } from './useCloudWorkspace';
import type { RevisionItem, RevisionLink, RevisionPlan, RevisionRound } from '@/types/revision';
import { revisionSchedule } from '@/services/revision';
import { applyProfileSyllabusPreset, importSyllabusSubjects, type PresetImport } from '@/services/syllabusPresetImport';
import type { Syllabus, SyllabusLink } from '@/types/syllabus';
import { applyLinkedCompletion, chapterTitle, emptySyllabus, linkedCompletion, updateStudentSyllabus } from '@/services/syllabus';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActiveView,
  AppSettings,
  ArchivedPlannerSummary,
  AttendanceRecord,
  AttendanceStatus,
  SchedulerDatabase,
  SyllabusPresetPreferences,
  StudentProfile,
  StudyDayItem,
  TaskCompletionStatus,
  TestRecord,
  FocusSession,
  FocusMode,
  FocusLockMode,
  PlannerMode,
  TodoItem,
  SubjectCategory,
  UseCase,
} from '@/types/scheduler';
import { defaultPlannerModes, getUseCase, isReviewUseCase, isWorkspaceViewAvailable, workspaceModes } from '@/services/workspaceModes';
import { getSubjectCatalog, getWorkspaceCategories, restoreSubjectDefaults, subjectKey, updateSubjectCatalog, type SubjectAction } from '@/services/subjectCategories';
import type { TimetableSchedule } from '@/types/timetable';
import { emptyTimetable } from '@/services/timetable';
import { timetableFor, timetableModeFor } from '@/services/timetableModes';
import { compareStudyDays, findPlannerSession, plannerSessions } from '@/services/timetablePlanner';
import { maxFocusSeconds } from '@/services/focusTime';
import { maxProfilesPerAccount, profileLimitMessage } from '@/services/workspaceDefaults';
import { getSubjectBadgeStyle } from '@/utils/subjectColors';
import { plainText } from '@/utils/plainText';
import { addDays, getDayName, isIsoCalendarDate, shiftIsoDate, toIsoDate } from '@/utils/dateUtils';

import { resolveTodo, saveTodo, validRecurrence } from '@/services/recurringTodos';
import { undoWorkspace } from '@/services/undoWorkspace';

type TodoFields = Pick<TodoItem, 'title' | 'subject' | 'priority' | 'dueDate' | 'recurrence'>;
type SessionFields = Pick<StudyDayItem, 'topic' | 'subject' | 'date' | 'notes' | 'status' | 'isTest'>;
type TestFields = Pick<TestRecord, 'title' | 'subject' | 'date' | 'notes' | 'status' | 'marksObtained' | 'maxMarks' | 'priority' | 'syllabusChapterIds' | 'revisionPlanId'>;

type NewStudent = Pick<StudentProfile, 'name' | 'grade' | 'targetExam'> & SyllabusPresetPreferences & {
  email?: string;
  useCase: UseCase;
  plannerModes: PlannerMode[];
};

interface SchedulerContextValue {
  db: SchedulerDatabase;
  isolated?: boolean;
  activeStudent: StudentProfile;
  studentStudyDays: StudyDayItem[];
  studyDaysForDates: (dates: string[]) => StudyDayItem[];
  useCase: UseCase;
  workspaceLabels: (typeof workspaceModes)[UseCase];
  hasAcademicTracking: boolean;
  categories: SubjectCategory[];
  subjectOptions: string[];
  subjectStyle: (name: string) => ReturnType<typeof getSubjectBadgeStyle>;
  changeCategory: (action: SubjectAction) => void;
  setUseCase: (mode: UseCase) => void;
  studentAttendance: AttendanceRecord[];
  studentTests: TestRecord[];
  syllabusTests: TestRecord[];
  syllabus: Syllabus;
  revisionPlans: RevisionPlan[];
  revisionItems: RevisionItem[];
  saveRevisionPlan: (plan: RevisionPlan, items: RevisionItem[], original?: { plan: RevisionPlan; items: RevisionItem[] }) => void;
  patchRevisionItems: (planId: string, ids: string[], fields: Partial<Pick<RevisionItem, 'r1' | 'r2' | 'r3' | 'confidence'>>) => void;
  archiveRevisionPlan: (planId: string, archived: boolean) => void;
  deleteRevisionPlan: (planId: string) => void;
  linkRevisionTest: (testId: string, planId?: string) => void;
  distributeRevision: (planId: string, destination: PlannerMode) => void;
  importSyllabusPreset: (presetId: string, subjects: PresetImport[], mode?: 'add' | 'replace') => void;
  restoreSchoolSyllabusPreset: () => void;
  updateSyllabus: (update: (value: Syllabus) => Syllabus) => void;
  scheduleSyllabus: (link: SyllabusLink, destination: PlannerMode, date: string) => void;
  openSyllabusFocus: (chapterId: string) => void;
  focusRequest?: { chapterId: string };
  clearFocusRequest: () => void;
  studentFocusSessions: FocusSession[];
  plannerModes: PlannerMode[];
  setPlannerModes: (modes: PlannerMode[]) => void;
  applyAiDrafts: (rows: AiDraft[]) => void;
  addTodo: (todo: Omit<TodoItem, 'id' | 'studentId' | 'completed' | 'date'>) => void;
  updateTodo: (id: string, input: TodoFields) => boolean;
  updateStudyDay: (id: string, input: SessionFields) => boolean;
  updateTest: (id: string, input: TestFields) => boolean;
  updateArchive: (id: string, name: string, modes: PlannerMode[]) => boolean;
  toggleTodo: (id: string) => void;
  deleteTodo: (id: string) => void;
  moveTodos: (ids: string[]) => void;
  moveStudyDays: (ids: string[]) => void;
  undoNotice?: { sequence: number; message: string; undo: () => void };
  dismissUndo: () => void;
  workspaceGeneration: number;
  restoreWorkspace: (data: SchedulerDatabase) => boolean;
  today: string;
  activeView: ActiveView;
  setActiveView: (view: ActiveView) => void;
  isViewAvailable: (view: ActiveView) => boolean;
  attendanceFilter: 'all' | 'present' | 'absent';
  openAttendanceFiltered: (filter: 'present' | 'absent') => void;
  switchStudent: (studentId: string) => void;
  addStudent: (profile: NewStudent) => void;
  updateStudentProfile: (
    studentId: string,
    updates: Partial<
      Pick<
        StudentProfile,
        | 'name'
        | 'grade'
        | 'email'
        | 'initials'
        | 'avatarBg'
        | 'avatar'
        | 'targetAttendance'
        | 'targetScore'
        | 'targetExam'
        | 'class10HindiCourse'
        | 'class10EnglishCourse'
        | 'presetSubjectSelections'
        | 'batch'
        | 'school'
        | 'plannerName'
        | 'plannerModes'
        | 'hiddenWorkspaceViews'
        | 'mobileShortcuts'
      >
    >
  ) => void;
  resetCurrentPlanner: (studentId: string) => void;
  createNewPlanner: (
    studentId: string,
    payload: { plannerName: string; subjects: string[]; seedStarterSessions?: boolean; modes: PlannerMode[] }
  ) => void;
  reactivatePlanner: (studentId: string, archiveId: string) => void;
  deleteArchivedPlanner: (studentId: string, archiveId: string) => void;
  removeStudent: (studentId: string) => void;
  toggleTaskStatus: (dayId: string, status: TaskCompletionStatus) => void;
  setAttendance: (date: string, status: AttendanceStatus | null, notes?: string) => void;
  toggleCatchUpDone: (dayId: string) => void;
  addStudyDays: (items: Array<Omit<StudyDayItem, 'id' | 'studentId' | 'source'>>) => void;
  deleteStudyDay: (dayId: string) => void;
  addManualTest: (payload: {
    title: string;
    kind?: TestRecord['kind'];
    syllabusChapterIds?: string[];
    revisionPlanId?: string;
    subject: string;
    date: string;
    marksObtained: number | null;
    maxMarks: number | null;
    notes: string;
  }) => void;
  deleteTest: (testId: string) => void;
  toggleReviewComplete: (id: string) => void;
  updateTimetable: (
    update: (previous: TimetableSchedule) => TimetableSchedule,
    undoMessage?: string,
    undo?: (before: TimetableSchedule, after: TimetableSchedule, current: TimetableSchedule) => TimetableSchedule,
  ) => void;
  recordFocusSession: (
    subject: string,
    durationSeconds: number,
    mode: FocusMode,
    chapterId?: string,
    revisionLink?: RevisionLink,
    metadata?: {
      note?: string;
      focusLockMode?: FocusLockMode;
      avoidedDistractions?: string[];
      distractionCount?: number;
      awaySeconds?: number;
      interrupted?: boolean;
    },
  ) => string | undefined;
  saveFocusSessionDetails: (id: string, note: string, checkOff?: { topicId: string } | { itemId: string; round: RevisionRound }) => void;
  deleteFocusSession: (id: string) => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  resetAllData?: () => void;
  cloudStatus?: string;
  cloudSyncState?: CloudSyncState;
  retryCloudSync?: () => void;
  syncWorkspace?: () => Promise<boolean>;
  importLocalData?: () => void;
  setThemePreference: (theme: 'light' | 'dark') => void;
}

const SchedulerContext = createContext<SchedulerContextValue | null>(null);

const DEFAULT_PLANNER_MODES: PlannerMode[] = ['planner'];

function saveStudyDay(db: SchedulerDatabase, day: StudyDayItem): StudyDayItem[] {
  return db.studyDays.some((item) => item.id === day.id && item.studentId === day.studentId)
    ? db.studyDays.map((item) => item.id === day.id && item.studentId === day.studentId ? day : item)
    : [...db.studyDays, day];
}

function rollOverTodos(db: SchedulerDatabase, today: string): SchedulerDatabase {
  if (db.settings.todoRollover === false || !db.todos?.some((todo) => !todo.recurrence && !todo.seriesId && !todo.skipped && !todo.completed && todo.date < today)) return db;
  return {
    ...db,
    todos: db.todos.map((todo) => !todo.recurrence && !todo.seriesId && !todo.skipped && !todo.completed && todo.date < today ? { ...todo, date: today } : todo),
  };
}

const AVATAR_PALETTE = ['#CCD5AE', '#D4A373', '#B5C496', '#C9A27E', '#A8B88E'];

function archivePlanner(db: SchedulerDatabase, student: StudentProfile): ArchivedPlannerSummary {
  const studyDays = db.studyDays.filter((day) => day.studentId === student.id);
  const tests = db.tests.filter((test) => test.studentId === student.id);
  const now = new Date();
  return {
    id: `arch-${now.getTime()}`,
    name: student.plannerName || 'Previous Planner',
    archivedAt: now.toISOString().slice(0, 10),
    modes: student.plannerModes,
    studyDaysCount: studyDays.filter((day) => !day.timetable?.skipped).length,
    testsCount: tests.length,
    snapshot: {
      studyDays,
      attendanceRecords: db.attendanceRecords.filter((record) => record.studentId === student.id),
      tests,
    },
  };
}

interface WorkspaceState {
  db: SchedulerDatabase;
  isolated?: boolean;
  // Evaluate against the latest workspace synchronously, including pending local edits.
  setDb: (update: (previous: SchedulerDatabase) => SchedulerDatabase) => void;
  replaceDb?: (next: SchedulerDatabase) => boolean;
  resetAllData?: () => void;
  status?: string;
  syncState?: CloudSyncState;
  retry?: () => void;
  sync?: () => Promise<boolean>;
  importLocalData?: () => void;
}

export function SchedulerProvider({ children, workspace }: { children: React.ReactNode; workspace: WorkspaceState }) {
  const { db, setDb } = workspace;
  const account = useAccount();
  const clearTimer = (profile: StudentProfile) => saveCheckpoint(checkpointKey(account?.session.user.id, profile.id));
  const undoSequence = useRef(0);
  const [undoNotice, setUndoNotice] = useState<SchedulerContextValue['undoNotice']>();
  const latestUndo = useRef<SchedulerContextValue['undoNotice']>();
  const undoTimeout = useRef<number>();
  const dismissUndo = () => {
    window.clearTimeout(undoTimeout.current);
    latestUndo.current = undefined;
    setUndoNotice(undefined);
  };
  useEffect(() => () => window.clearTimeout(undoTimeout.current), []);
  const applyChange = (message: string | undefined, update: (previous: SchedulerDatabase) => SchedulerDatabase, restore = undoWorkspace) => {
    let inverse: ((current: SchedulerDatabase) => SchedulerDatabase) | undefined;
    setDb((before) => {
      const after = update(before);
      if (message && after !== before) inverse = (current) => current.students.some(({ id }) => id === activeStudent.id)
        ? restore(before, after, current) : current;
      return after;
    });
    if (!inverse || !message) return;
    const revert = inverse;
    const notice = { sequence: ++undoSequence.current, message, undo: () => {
      if (notice !== latestUndo.current) return;
      dismissUndo();
      setDb(revert);
    } };
    window.clearTimeout(undoTimeout.current);
    latestUndo.current = notice;
    setUndoNotice(notice);
    undoTimeout.current = window.setTimeout(dismissUndo, 6500);
  };
  const [workspaceGeneration, setWorkspaceGeneration] = useState(0);
  const restoreWorkspace = (data: SchedulerDatabase) => {
    if (workspace.replaceDb && !workspace.replaceDb(data)) return false;
    if (!workspace.replaceDb) setDb(() => data);
    dismissUndo();
    db.students.forEach(clearTimer);
    setWorkspaceGeneration((generation) => generation + 1);
    setFocusRequest(undefined);
    setActiveView('dashboard');
    return true;
  };
  const [requestedView, setActiveView] = useState<ActiveView>('dashboard');
  const [focusRequest, setFocusRequest] = useState<{ studentId: string; chapterId: string }>();
  const clearFocusRequest = useCallback(() => setFocusRequest(undefined), []);
  const [today, setToday] = useState(() => toIsoDate(new Date()));
  useEffect(() => {
    let timeout: number;
    const refresh = () => {
      window.clearTimeout(timeout);
      const now = new Date();
      setToday(toIsoDate(now));
      setDb((previous) => rollOverTodos(previous, toIsoDate(now)));
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timeout = window.setTimeout(refresh, midnight.getTime() - now.getTime());
    };
    refresh();
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [setDb]);
  useEffect(() => {
    if (db.todos?.some((todo) => !todo.recurrence && !todo.seriesId && !todo.skipped && !todo.completed && todo.date < today)) {
      setDb((previous) => rollOverTodos(previous, today));
    }
  }, [db.todos, db.settings.todoRollover, setDb, today]);
  const [attendanceFilter, setAttendanceFilter] = useState<'all' | 'present' | 'absent'>('all');
  const activeStudent = useMemo(
    () => db.students.find((s) => s.id === db.activeStudentId) ?? db.students[0],
    [db.students, db.activeStudentId]
  );

  const savedStudyDays = useMemo(
    () => db.studyDays.filter((day) => day.studentId === activeStudent.id),
    [db.studyDays, activeStudent.id]
  );
  const studentStudyDays = useMemo(
    () => savedStudyDays.filter((day) => !day.timetable?.skipped).sort((a, b) => compareStudyDays(a, b)),
    [savedStudyDays]
  );

  const studentAttendance = useMemo(
    () =>
      (db.attendanceRecords ?? [])
        .filter((a) => a.studentId === activeStudent.id)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [db.attendanceRecords, activeStudent.id]
  );

  const studentTests = useMemo(
    () =>
      db.tests
        .filter((t) => t.studentId === activeStudent.id)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [db.tests, activeStudent.id]
  );

  const studentFocusSessions = useMemo(
    () => (db.focusSessions ?? []).filter((session) => session.studentId === activeStudent.id),
    [db.focusSessions, activeStudent.id]
  );

  const useCase = getUseCase(activeStudent.useCase);
  const workspaceLabels = workspaceModes[useCase];
  const syllabusTests = useMemo(() => [
    ...(activeStudent.archivedPlanners ?? []).flatMap(({ snapshot }) => snapshot?.tests ?? []),
    ...studentTests,
  ], [activeStudent.archivedPlanners, studentTests]);
  const syllabus = useCase === 'study' ? activeStudent.syllabus ?? emptySyllabus : emptySyllabus;
  const revisionPlans = useMemo(() => useCase === 'study'
    ? (db.revisionPlans ?? []).filter((plan) => plan.studentId === activeStudent.id) : [], [db.revisionPlans, activeStudent.id, useCase]);
  const revisionItems = useMemo(() => {
    const ids = new Set(revisionPlans.map(({ id }) => id));
    return (db.revisionItems ?? []).filter((item) => ids.has(item.planId));
  }, [db.revisionItems, revisionPlans]);

  const ownsRevision = (state: SchedulerDatabase, planId: string) =>
    state.students.some((student) => student.id === activeStudent.id && getUseCase(student.useCase) === 'study')
    && state.revisionPlans?.some((plan) => plan.id === planId && plan.studentId === activeStudent.id);
  const selectedRevisionPlan = (id?: string) => revisionPlans.find((plan) => plan.id === id);

  const saveRevisionPlan = (plan: RevisionPlan, items: RevisionItem[], original?: { plan: RevisionPlan; items: RevisionItem[] }) => {
    if (useCase !== 'study' || plan.studentId !== activeStudent.id || !plan.name.trim()
      || !isIsoCalendarDate(plan.startDate) || !isIsoCalendarDate(plan.endDate) || plan.startDate > plan.endDate) return;
    applyChange('Revision plan saved', (previous) => {
      const plans = previous.revisionPlans ?? [];
      const existing = plans.find(({ id }) => id === plan.id);
      if ((original && (!existing || !ownsRevision(previous, plan.id) || existing.archived)) || (!original && existing)) return previous;
      const { name, category, scope, startDate, endDate, subjectExamDates } = plan;
      const details = { name, category, scope, startDate, endDate, subjectExamDates };
      const changed = original ? Object.fromEntries(Object.entries(details).filter(([key, value]) =>
        JSON.stringify(value) !== JSON.stringify(original.plan[key as keyof typeof details]))) : details;
      const next = existing ? { ...existing, ...changed } : plan;
      const revisionItems = previous.revisionItems ?? [];
      const originals = new Map(original?.items.map((item) => [item.id, item]));
      const drafts = new Map(items.filter(({ planId }) => planId === plan.id).map((item) => [item.id, item]));
      return {
        ...previous,
        revisionPlans: existing ? plans.map((entry) => entry.id === plan.id ? next : entry) : [...plans, next],
        revisionItems: [...revisionItems.filter((item) => item.planId !== plan.id || !originals.has(item.id) || drafts.has(item.id)).map((item) => {
          const draft = drafts.get(item.id);
          if (item.planId !== plan.id || !draft) return item;
          drafts.delete(item.id);
          const baseline = originals.get(item.id);
          return {
            ...item,
            title: baseline && draft.title === baseline.title ? item.title : draft.title,
            subject: baseline && draft.subject === baseline.subject ? item.subject : draft.subject,
            selected: baseline && draft.selected === baseline.selected ? item.selected : draft.selected,
          };
        }), ...Array.from(drafts.values()).filter(({ id }) => !originals.has(id))],
      };
    });
  };

  const patchRevisionItems: SchedulerContextValue['patchRevisionItems'] = (planId, ids, fields) => {
    const matching = new Set(ids);
    setDb((previous) => !ownsRevision(previous, planId) || previous.revisionPlans?.find(({ id }) => id === planId)?.archived ? previous : ({
      ...previous, revisionItems: previous.revisionItems?.map((item) =>
        item.planId === planId && item.selected && matching.has(item.id) ? { ...item, ...fields } : item),
    }));
  };

  const archiveRevisionPlan = (planId: string, archived: boolean) => {
    setDb((previous) => !ownsRevision(previous, planId) ? previous : ({
      ...previous, revisionPlans: previous.revisionPlans?.map((plan) => plan.id === planId ? { ...plan, archived } : plan),
    }));
  };

  const deleteRevisionPlan = (planId: string) => {
    setDb((previous) => !ownsRevision(previous, planId) ? previous : ({
      ...previous,
      revisionPlans: previous.revisionPlans?.filter(({ id }) => id !== planId),
      revisionItems: previous.revisionItems?.filter((item) => item.planId !== planId),
      tests: previous.tests.map((test) => test.studentId === activeStudent.id && test.revisionPlanId === planId
        ? { ...test, revisionPlanId: undefined } : test),
    }));
  };

  const linkRevisionTest = (testId: string, planId?: string) => {
    if (useCase !== 'study') return;
    setDb((previous) => planId && !ownsRevision(previous, planId) ? previous : ({
      ...previous, tests: previous.tests.map((test) => test.id === testId && test.studentId === activeStudent.id && !test.kind
        ? { ...test, revisionPlanId: planId } : test),
    }));
  };

  const distributeRevision = (planId: string, destination: PlannerMode) => {
    setDb((previous) => {
      const student = previous.students.find(({ id }) => id === activeStudent.id);
      const plan = previous.revisionPlans?.find(({ id }) => id === planId);
      if (!student || !plan || plan.archived || !ownsRevision(previous, planId)
        || !(student.plannerModes ?? DEFAULT_PLANNER_MODES).includes(destination)) return previous;

      const items = previous.revisionItems ?? [];
      const assignments = revisionSchedule(plan, items.filter((item) => item.planId === planId), today);
      const days = previous.studyDays;
      const todos = previous.todos ?? [];
      const targets = new Map<string, string>();
      const newDays: StudyDayItem[] = [];
      const newTodos: TodoItem[] = [];
      for (const { chapter, date: proposed } of assignments) {
        const deadline = plan.subjectExamDates[chapter.subject] || plan.endDate;
        const savedDate = chapter.targetDate;
        const date = savedDate && savedDate >= today && savedDate >= plan.startDate && savedDate <= deadline ? savedDate : proposed;
        const revisionTarget = { planId, chapterId: chapter.id };
        const matches = (entry: { studentId: string; revisionTarget?: RevisionLink }) =>
          entry.studentId === student.id && entry.revisionTarget?.planId === planId && entry.revisionTarget.chapterId === chapter.id;
        const existing = destination === 'todos' ? todos.find(matches) : days.find(matches);
        if (existing) { targets.set(chapter.id, 'dueDate' in existing ? existing.dueDate : existing.date); continue; }
        const id = 'revision-target:' + chapter.id;
        const record = { id, studentId: student.id, subject: chapter.subject, date, revisionTarget };
        const title = ('Revision: ' + chapter.title).slice(0, 200);
        if (destination === 'todos') newTodos.push({ ...record, title, dueDate: date, priority: 'Medium', completed: false });
        else newDays.push({ ...record, topic: title, day: getDayName(date), status: 'pending', isTest: false, source: 'manual' });
        targets.set(chapter.id, date);
      }
      if (!targets.size) return previous;
      return {
        ...previous, studyDays: [...days, ...newDays], todos: [...todos, ...newTodos],
        revisionItems: items.map((item) => item.planId === planId && targets.has(item.id) ? { ...item, targetDate: targets.get(item.id) } : item),
      };
    });
  };

  const updateSyllabus = (update: (value: Syllabus) => Syllabus) =>
    setDb((previous) => updateStudentSyllabus(previous, activeStudent.id, update, today));
  const openSyllabusFocus = (chapterId: string) => {
    if (!isViewAvailable('focus') || !syllabus.chapters.some(({ id }) => id === chapterId)) return;
    setFocusRequest({ studentId: activeStudent.id, chapterId });
    setActiveView('focus');
  };
  const scheduleSyllabus = (link: SyllabusLink, destination: PlannerMode, date: string) => {
    if (!isIsoCalendarDate(date)) return;
    const id = crypto.randomUUID();
    setDb((previous) => {
      const student = previous.students.find((entry) => entry.id === activeStudent.id);
      if (!student || getUseCase(student.useCase) !== 'study' || !(student.plannerModes ?? DEFAULT_PLANNER_MODES).includes(destination)) return previous;
      const chapters = student.syllabus?.chapters ?? [];
      if (linkedCompletion(chapters, link) !== false) return previous;
      const chapter = chapters.find((item) => item.id === link.chapterId)!;
      const topic = chapter.topics.find((item) => item.id === link.topicId);
      const title = topic ? topic.title + ' · ' + chapterTitle(chapter) : chapterTitle(chapter);
      const record = { id, studentId: student.id, subject: chapter.subject, syllabusLink: link };
      const matches = (entry: { studentId: string; syllabusLink?: SyllabusLink }) =>
        entry.studentId === student.id && entry.syllabusLink?.chapterId === link.chapterId
          && entry.syllabusLink.topicId === link.topicId;
      if (destination === 'todos') {
        const todos = previous.todos ?? [];
        return todos.some((item) => matches(item) && item.date === date) ? previous : {
          ...previous, todos: [...todos, { ...record, title: title.slice(0, 200), date, dueDate: date, priority: 'Medium', completed: false }],
        };
      }
      return previous.studyDays.some((item) => matches(item) && item.date === date) ? previous : {
        ...previous, studyDays: [...previous.studyDays, {
          ...record, topic: title.slice(0, 200), date, day: getDayName(date), status: 'pending', isTest: false, source: 'manual',
        }],
      };
    });
  };
  const validTestLinks = (ids: string[]) => {
    const available = new Set(syllabus.chapters.map(({ id }) => id));
    return [...new Set(ids)].filter((id) => available.has(id));
  };
  // Preserve scorecard access for profiles that previously enabled academic tracking.
  const hasAcademicTracking = useCase === 'study' || activeStudent.academicPdf === true;
  const categories = useMemo(() => getWorkspaceCategories(db, activeStudent.id, useCase), [db, activeStudent.id, useCase]);
  const studyDaysForDates = useCallback(
    (dates: string[]) => plannerSessions(activeStudent, categories, savedStudyDays, dates, today),
    [activeStudent, categories, savedStudyDays, today],
  );
  const resolveStudyDay = (previous: SchedulerDatabase, id: string) => {
    const student = previous.students.find((item) => item.id === activeStudent.id);
    if (!student) return;
    const saved = previous.studyDays.find((day) => day.id === id && day.studentId === student.id);
    if (saved && !saved.timetable) return saved;
    const currentCategories = getWorkspaceCategories(previous, student.id, getUseCase(student.useCase));
    return findPlannerSession(student, currentCategories, saved, id, today);
  };
  const subjectOptions = useMemo(() => categories.filter(({ active }) => active).map(({ name }) => name), [categories]);
  const subjectStyle = (name: string) => getSubjectBadgeStyle(name, categories.find((item) => subjectKey(item.name) === subjectKey(name))?.color);
  const changeCategory = (action: SubjectAction) => setDb((previous) => updateSubjectCatalog(previous, activeStudent.id, useCase, action));
  const setUseCase = (mode: UseCase) => {
    if (mode !== 'study') setFocusRequest(undefined);
    setDb((previous) => {
      const student = previous.students.find(({ id }) => id === activeStudent.id);
      if (!student || getUseCase(student.useCase) === mode) return previous;
      const previousMode = getUseCase(student.useCase);
      const catalog = getSubjectCatalog(previous, student.id, previousMode);
      const categoryModes = student.categoryModes ?? [previousMode];
      const modes = student.plannerModes?.length ? student.plannerModes : DEFAULT_PLANNER_MODES;
      const plannerModes = [...new Set([...modes, ...defaultPlannerModes(mode)])];
      return {
        ...previous,
        students: previous.students.map((entry) => entry.id === student.id ? { ...entry, useCase: mode, plannerModes, categoryModes: [...new Set([...categoryModes, mode])] } : entry),
        userSubjects: { ...previous.userSubjects, [student.id]: categoryModes.includes(mode) ? catalog : restoreSubjectDefaults(catalog, mode, false, student) },
      };
    });
  };
  const plannerModes = activeStudent.plannerModes?.length
    ? activeStudent.plannerModes
    : DEFAULT_PLANNER_MODES;
  const isViewAvailable = (view: ActiveView) =>
    isWorkspaceViewAvailable(view, useCase, plannerModes, hasAcademicTracking, activeStudent.hiddenWorkspaceViews);
  const activeView = isViewAvailable(requestedView) ? requestedView : 'dashboard';

  const setPlannerModes = (modes: PlannerMode[]) => {
    if (!modes.length) return;
    setDb((previous) => ({
      ...previous,
      students: previous.students.map((student) =>
        student.id === activeStudent.id ? { ...student, plannerModes: modes } : student
      ),
    }));
    if ((activeView === 'planner' || activeView === 'todos') && !modes.includes(activeView)) {
      setActiveView('dashboard');
    }
  };

  const applyAiDrafts = (rows: AiDraft[]) => {
    const sessions: StudyDayItem[] = [];
    const tasks: TodoItem[] = [];
    const tests: TestRecord[] = [];
    for (const row of rows) {
      const { date, kind, priority } = row;
      const title = plainText(row.title);
      const subject = plainText(row.subject);
      if (!row.selected || !title || !subject || !isIsoCalendarDate(date)
        || !isViewAvailable(kind === 'sessions' ? 'planner' : kind)) continue;
      const base = { id: crypto.randomUUID(), studentId: activeStudent.id, date, subject };
      if (kind === 'sessions') sessions.push({ ...base, topic: title, day: getDayName(date),
        source: 'manual', status: 'pending', isTest: false });
      else if (kind === 'todos') tasks.push({ ...base, title, priority, dueDate: date, completed: false,
        date: date < today && db.settings.todoRollover !== false ? today : date });
      else tests.push({ ...base, title, priority, kind: isReviewUseCase(useCase) ? 'review' : undefined,
        marksObtained: null, maxMarks: null, status: 'pending', source: 'manual' });
    }
    if (!sessions.length && !tasks.length && !tests.length) return;
    applyChange('Selected items added', previous => ({
      ...previous, studyDays: [...previous.studyDays, ...sessions],
      todos: [...(previous.todos ?? []), ...tasks], tests: [...previous.tests, ...tests],
    }));
  };

  const addTodo = (input: Omit<TodoItem, 'id' | 'studentId' | 'completed' | 'date'>) => {
    const title = plainText(input.title).slice(0, 200);
    const subject = plainText(input.subject).slice(0, 100);
    if (!title || !subject || !isIsoCalendarDate(input.dueDate) || !['High', 'Medium', 'Low'].includes(input.priority) || !validRecurrence(input.recurrence)) return;
    const todo: TodoItem = {
      ...input,
      subject,
      id: crypto.randomUUID(),
      studentId: activeStudent.id,
      title,
      date: !input.recurrence && input.dueDate < today && db.settings.todoRollover !== false ? today : input.dueDate,
      completed: false,
    };
    setDb((previous) => ({ ...previous, todos: [...(previous.todos ?? []), todo] }));
  };

  const updateTodo = (id: string, input: TodoFields) => {
    const title = plainText(input.title).slice(0, 200);
    const subject = plainText(input.subject).slice(0, 100);
    if (!title || !subject || !isIsoCalendarDate(input.dueDate) || !['High', 'Medium', 'Low'].includes(input.priority) || !validRecurrence(input.recurrence)) return false;
    const newSeriesId = crypto.randomUUID();
    const original = resolveTodo(db.todos ?? [], id, activeStudent.id, today);
    applyChange(original && original.dueDate !== input.dueDate ? 'Task rescheduled' : undefined, (previous) => {
      const todos = previous.todos ?? [];
      const item = resolveTodo(todos, id, activeStudent.id, today);
      if (!item) return previous;
      const { recurrence, ...fields } = input;
      const series = todos.find((entry) => entry.id === item.seriesId && entry.recurrence);
      const date = item.dueDate === input.dueDate ? item.date : input.dueDate;
      if (!item.seriesId && recurrence && !item.completed && !item.syllabusLink && !item.revisionTarget) {
        return { ...previous, todos: saveTodo(todos, { ...item, ...fields, title, subject, date, recurrence }) };
      }
      const updated = { ...item, ...fields, title, subject,
        date: !item.seriesId && !item.completed && previous.settings.todoRollover !== false && date < today ? today : date };
      let next = saveTodo(todos, updated);
      if (series) {
        next = recurrence
          ? saveTodo(next, { ...series, title, subject, priority: input.priority, recurrence })
          : next.filter((entry) => entry.id !== series.id && (entry.seriesId !== series.id || entry.id === updated.id || entry.completed || entry.date < today));
      } else if (recurrence) {
        // Keep the original linked or completed task as its own record.
        next.push({ ...updated, id: newSeriesId, seriesId: undefined, completed: false, syllabusLink: undefined, revisionTarget: undefined,
          date: shiftIsoDate(date, recurrence.kind === 'weekly' ? 7 : 1), recurrence });
      }
      return { ...previous, todos: next };
    });
    return true;
  };

  const updateStudyDay = (id: string, input: SessionFields) => {
    const topic = plainText(input.topic).slice(0, 200);
    if (!topic || !isIsoCalendarDate(input.date) || !['pending', 'completed', 'incomplete', 'holiday'].includes(input.status)) return false;
    const subject = plainText(input.subject).slice(0, 100);
    const notes = plainText(input.notes ?? '').slice(0, 2000);
    const newTestId = crypto.randomUUID();
    const original = resolveStudyDay(db, id);
    const feedback = original && (original.date !== input.date ? 'Session rescheduled'
      : original.status !== input.status ? 'Session status updated' : undefined);
    applyChange(feedback, (previous) => {
      const day = resolveStudyDay(previous, id);
      if (!day) return previous;
      const linked = previous.tests.filter((test) => test.studyDayId === id && test.studentId === day.studentId);
      const tests = previous.tests.flatMap((test) => {
        if (!linked.includes(test)) return [test];
        if (input.isTest) return [{ ...test, title: topic, subject, date: input.date }];
        return test.status !== 'pending' || test.notes ? [{ ...test, studyDayId: undefined }] : [];
      });
      if (input.isTest && linked.length === 0) {
        tests.push({ id: newTestId, studentId: day.studentId, studyDayId: id,
          title: topic, subject, date: input.date, source: 'manual',
          kind: isReviewUseCase(useCase) ? 'review' : undefined,
          status: 'pending', marksObtained: null, maxMarks: null,
          syllabusChapterIds: useCase === 'study' && day.syllabusLink ? [day.syllabusLink.chapterId] : undefined });
      }
      const updated = { ...day, ...input, topic, subject, notes, day: getDayName(input.date) };
      if (day.timetable) {
        const fields = ['topic', 'subject', 'date', 'notes'] as const;
        const overrides = fields.filter((field) => day.timetable?.overrides?.includes(field)
          || (day[field] ?? '') !== updated[field] || (input.isTest && field !== 'notes'));
        updated.timetable = { ...day.timetable, overrides };
      }
      const next = { ...previous, tests, studyDays: saveStudyDay(previous, updated) };
      return input.status !== day.status && input.status !== 'holiday'
        ? applyLinkedCompletion(next, day.studentId, day.syllabusLink, input.status === 'completed', today) : next;
    });
    return true;
  };

  const updateTest = (id: string, input: TestFields) => {
    const title = plainText(input.title).slice(0, 200);
    if (!title || !isIsoCalendarDate(input.date) || !['pending', 'graded', 'not_conducted', 'missed', 'holiday'].includes(input.status)) return false;
    const entry = studentTests.find((test) => test.id === id);
    if (!entry) return false;
    const scored = entry.kind !== 'review' && input.status === 'graded';
    if (scored && (input.marksObtained === null || input.maxMarks === null
      || !Number.isFinite(input.marksObtained) || !Number.isFinite(input.maxMarks)
      || input.maxMarks <= 0 || input.marksObtained < 0 || input.marksObtained > input.maxMarks)) return false;
    const subject = plainText(input.subject).slice(0, 100);
    const gradedAt = new Date().toISOString();
    const feedback = entry.date !== input.date ? 'Entry rescheduled'
      : entry.status !== input.status || (scored && (entry.marksObtained !== input.marksObtained || entry.maxMarks !== input.maxMarks))
        ? 'Entry status or score updated' : undefined;
    applyChange(feedback, (previous) => ({
      ...previous,
      tests: previous.tests.map((test) => test.id === id && test.studentId === activeStudent.id
        ? { ...test, ...input, title, subject,
          revisionPlanId: useCase === 'study' && !test.kind && input.revisionPlanId !== undefined
            ? selectedRevisionPlan(input.revisionPlanId)?.id : test.revisionPlanId,
          syllabusChapterIds: useCase === 'study' && input.syllabusChapterIds ? validTestLinks(input.syllabusChapterIds) : test.syllabusChapterIds,
          notes: plainText(input.notes ?? '').slice(0, 2000),
          gradedAt: scored ? (input.marksObtained === test.marksObtained && input.maxMarks === test.maxMarks
            ? test.gradedAt ?? gradedAt : gradedAt) : undefined,
          marksObtained: scored ? input.marksObtained : null, maxMarks: scored ? input.maxMarks : null }
        : test),
      studyDays: previous.studyDays.map((day) => {
        if (day.id !== entry.studyDayId || day.studentId !== activeStudent.id) return day;
        const timetable = day.timetable && { ...day.timetable,
          overrides: [...new Set([...(day.timetable.overrides ?? []), 'topic', 'subject', 'date'] as const)] };
        return { ...day, topic: title, subject, date: input.date, day: getDayName(input.date), timetable };
      }),
    }));
    return true;
  };

  const updateArchive = (id: string, name: string, modes: PlannerMode[]) => {
    const clean = plainText(name).slice(0, 100);
    if (!clean || !modes.length) return false;
    setDb((previous) => ({
      ...previous,
      students: previous.students.map((student) => student.id === activeStudent.id
        ? { ...student, archivedPlanners: student.archivedPlanners?.map((archive) =>
          archive.id === id ? { ...archive, name: clean, modes } : archive) }
        : student),
    }));
    return true;
  };

  const toggleTodo = (id: string) => {
    const original = resolveTodo(db.todos ?? [], id, activeStudent.id, today);
    applyChange(original?.completed ? 'Task reopened' : 'Task completed', (previous) => {
      const todos = previous.todos ?? [];
      const todo = resolveTodo(todos, id, activeStudent.id, today);
      if (!todo) return previous;
      const completed = !todo.completed;
      const date = !todo.seriesId && !completed && previous.settings.todoRollover !== false && todo.date < today ? today : todo.date;
      const next = { ...previous, todos: saveTodo(todos, { ...todo, completed, date }) };
      return applyLinkedCompletion(next, todo.studentId, todo.syllabusLink, completed, today);
    });
  };

  const deleteTodo = (id: string) => {
    applyChange('Task deleted', (previous) => {
      const todos = previous.todos ?? [];
      const todo = resolveTodo(todos, id, activeStudent.id, today);
      if (!todo) return previous;
      return { ...previous, todos: todo.seriesId ? saveTodo(todos, { ...todo, skipped: true })
        : todos.filter((item) => item.id !== id) };
    });
  };

  const moveTodos = (ids: string[]) => {
    applyChange(ids.length > 1 ? 'Tasks moved one day' : 'Task moved one day', (previous) => {
      const saved = previous.todos ?? [];
      let todos = saved;
      for (const id of new Set(ids)) {
        const item = resolveTodo(saved, id, activeStudent.id, today);
        if (!item || item.completed) continue;
        const date = shiftIsoDate(item.date, 1);
        todos = saveTodo(todos, { ...item, date, dueDate: date });
      }
      return todos === saved ? previous : { ...previous, todos };
    });
  };

  const moveStudyDays = (ids: string[]) => {
    applyChange(ids.length > 1 ? 'Sessions moved one day' : 'Session moved one day', (previous) => {
      let studyDays = previous.studyDays;
      const dates = new Map<string, string>();
      for (const id of new Set(ids)) {
        const day = resolveStudyDay(previous, id);
        if (!day || day.status === 'completed' || day.status === 'holiday') continue;
        const date = shiftIsoDate(day.date, 1);
        const timetable = day.timetable && { ...day.timetable,
          overrides: [...new Set([...(day.timetable.overrides ?? []), 'date'] as const)] };
        dates.set(id, date);
        studyDays = saveStudyDay({ ...previous, studyDays }, { ...day, date, day: getDayName(date), timetable });
      }
      if (!dates.size) return previous;
      return { ...previous, studyDays, tests: previous.tests.map((test) => {
        const date = test.studentId === activeStudent.id && test.studyDayId ? dates.get(test.studyDayId) : undefined;
        return date ? { ...test, date } : test;
      }) };
    });
  };

  const navigateToView = (view: ActiveView) => {
    if (!isViewAvailable(view)) return;
    if (view === 'attendance') setAttendanceFilter('all');
    setActiveView(view);
  };

  const openAttendanceFiltered = (filter: 'present' | 'absent') => {
    if (!isViewAvailable('attendance')) return;
    setAttendanceFilter(filter);
    setActiveView('attendance');
  };

  const switchStudent = (studentId: string) => {
    setFocusRequest(undefined);
    setDb((prev) => ({ ...prev, activeStudentId: studentId }));
  };

  const addStudent = ({ name, grade, targetExam, email, useCase, plannerModes,
    class10HindiCourse, class10EnglishCourse, presetSubjectSelections }: NewStudent) => {
    if (db.students.length >= maxProfilesPerAccount) throw new Error(profileLimitMessage);
    const cleanName = plainText(name);
    if (!cleanName || !plannerModes.length) return;
    const words = cleanName.split(/\s+/);
    const initials = words
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('');

    const newStudent: StudentProfile = {
      id: crypto.randomUUID(),
      name: cleanName,
      grade: plainText(grade),
      ...(useCase === 'study' ? { class10HindiCourse, class10EnglishCourse, presetSubjectSelections } : {}),
      ...(targetExam && useCase === 'study' ? { targetExam: plainText(targetExam) } : {}),
      useCase,
      plannerModes,
      email: plainText(email ?? '') || `${cleanName.toLowerCase().replace(/\s+/g, '.')}@scheduler.edu`,
      initials: initials || 'ST',
      avatarBg: AVATAR_PALETTE[db.students.length % AVATAR_PALETTE.length],
      targetAttendance: 85,
    };

    setDb((prev) => prev.students.length >= maxProfilesPerAccount ? prev : applyProfileSyllabusPreset({
      ...prev,
      students: [...prev.students, newStudent],
      activeStudentId: newStudent.id,
    }, newStudent.id, today, 'add'));
  };

  const removeStudent = (studentId: string) => {
    const removed = db.students.find(profile => profile.id === studentId);
    if (removed && db.students.length > 1) clearTimer(removed);
    dismissUndo();
    setDb((prev) => {
      if (prev.students.length <= 1) return prev;
      const remainingStudents = prev.students.filter((s) => s.id !== studentId);
      const nextActiveId =
        prev.activeStudentId === studentId
          ? remainingStudents[0].id
          : prev.activeStudentId;

      return {
        ...prev,
        students: remainingStudents,
        userSubjects: Object.fromEntries(Object.entries(prev.userSubjects ?? {}).filter(([id]) => id !== studentId)),
        activeStudentId: nextActiveId,
        studyDays: prev.studyDays.filter((d) => d.studentId !== studentId),
        attendanceRecords: (prev.attendanceRecords ?? []).filter(
          (a) => a.studentId !== studentId
        ),
        tests: prev.tests.filter((t) => t.studentId !== studentId),
        todos: prev.todos?.filter((todo) => todo.studentId !== studentId),
        focusSessions: prev.focusSessions?.filter((session) => session.studentId !== studentId),
        revisionPlans: prev.revisionPlans?.filter((plan) => plan.studentId !== studentId),
        revisionItems: prev.revisionItems?.filter((item) => !prev.revisionPlans?.some((plan) => plan.id === item.planId && plan.studentId === studentId)),
      };
    });
  };

  const updateStudentProfile = (
    studentId: string,
    updates: Partial<
      Pick<
        StudentProfile,
        | 'name'
        | 'grade'
        | 'email'
        | 'initials'
        | 'avatarBg'
        | 'avatar'
        | 'targetAttendance'
        | 'targetScore'
        | 'targetExam'
        | 'class10HindiCourse'
        | 'class10EnglishCourse'
        | 'presetSubjectSelections'
        | 'batch'
        | 'school'
        | 'plannerName'
        | 'plannerModes'
        | 'hiddenWorkspaceViews'
        | 'mobileShortcuts'
      >
    >
  ) => {
    if (updates.plannerModes?.length === 0) return;
    const cleaned = Object.fromEntries(Object.entries(updates).map(([key, value]) =>
      [key, typeof value === 'string' ? plainText(value) : value]
    ));
    setDb((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === studentId ? { ...s, ...cleaned } : s
      ),
    }));
  };

  const resetCurrentPlanner = (studentId: string) => {
    dismissUndo();
    setDb((prev) => ({
      ...prev,
      studyDays: prev.studyDays.map((day) =>
        day.studentId === studentId
          ? { ...day, status: day.status === 'holiday' ? 'holiday' : 'pending', catchUpCompleted: false }
          : day
      ),
      attendanceRecords: (prev.attendanceRecords ?? []).filter(
        (a) => a.studentId !== studentId
      ),
      tests: prev.tests.map((test) =>
        test.studentId === studentId
          ? {
              ...test,
              marksObtained: null,
              maxMarks: null,
              status: 'pending',
              notes: '',
            }
          : test
      ),
    }));
  };

  const createNewPlanner = (
    studentId: string,
    payload: { plannerName: string; subjects: string[]; seedStarterSessions?: boolean; modes: PlannerMode[] }
  ) => {
    if (!payload.modes.length) return;
    const cleanName = plainText(payload.plannerName) || (useCase === 'study' ? 'New Study Planner' : 'New Planner');
    setDb((prev) => {
      const nextStudents = prev.students.map((student) =>
        student.id === studentId
          ? {
              ...student,
              plannerName: cleanName,
              plannerModes: payload.modes,
              archivedPlanners: [
                archivePlanner(prev, student),
                ...(student.archivedPlanners ?? []),
              ].slice(0, 5),
            }
          : student
      );

      const starterDays: StudyDayItem[] = [];
      if (payload.seedStarterSessions && payload.subjects.length > 0) {
        const now = new Date();
        payload.subjects.forEach((subject, idx) => {
          const iso = toIsoDate(addDays(now, idx));
          starterDays.push({
            id: `newplan-${Date.now()}-${idx}`,
            studentId,
            date: iso,
            day: getDayName(iso),
            subject,
            topic: `${subject} — Kickoff Study Session`,
            isTest: false,
            status: 'pending',
            source: 'manual',
          });
        });
      }

      return {
        ...prev,
        students: nextStudents,
        studyDays: [
          ...prev.studyDays.filter((d) => d.studentId !== studentId),
          ...starterDays,
        ],
        attendanceRecords: (prev.attendanceRecords ?? []).filter(
          (a) => a.studentId !== studentId
        ),
        tests: prev.tests.filter((t) => t.studentId !== studentId),
      };
    });
  };

  const reactivatePlanner = (studentId: string, archiveId: string) => {
    dismissUndo();
    setDb((prev) => {
      const student = prev.students.find((s) => s.id === studentId);
      const archive = student?.archivedPlanners?.find((item) => item.id === archiveId);
      if (!student || !archive?.snapshot) return prev;

      return {
        ...prev,
        students: prev.students.map((item) =>
          item.id === studentId
            ? {
                ...item,
                plannerName: archive.name,
                plannerModes: archive.modes ?? item.plannerModes,
                archivedPlanners: [
                  archivePlanner(prev, student),
                  ...(item.archivedPlanners ?? []).filter((entry) => entry.id !== archiveId),
                ].slice(0, 5),
              }
            : item
        ),
        studyDays: [
          ...prev.studyDays.filter((item) => item.studentId !== studentId),
          ...archive.snapshot.studyDays,
        ],
        attendanceRecords: [
          ...(prev.attendanceRecords ?? []).filter((item) => item.studentId !== studentId),
          ...archive.snapshot.attendanceRecords,
        ],
        tests: [
          ...prev.tests.filter((item) => item.studentId !== studentId),
          ...archive.snapshot.tests,
        ],
      };
    });
  };

  const deleteArchivedPlanner = (studentId: string, archiveId: string) => {
    setDb((prev) => ({
      ...prev,
      students: prev.students.map((student) =>
        student.id === studentId
          ? {
              ...student,
              archivedPlanners: (student.archivedPlanners ?? []).filter(
                (archive) => archive.id !== archiveId
              ),
            }
          : student
      ),
    }));
  };

  const toggleTaskStatus = (dayId: string, status: TaskCompletionStatus) => {
    applyChange('Session status updated', (prev) => {
      const day = resolveStudyDay(prev, dayId);
      if (!day) return prev;
      const next = { ...prev, studyDays: saveStudyDay(prev, {
        ...day, status, catchUpCompleted: status === 'incomplete' ? false : day.catchUpCompleted,
      }) };
      return status !== 'holiday' ? applyLinkedCompletion(next, day.studentId, day.syllabusLink, status === 'completed', today) : next;
    });
  };

  const setAttendance = (
    date: string,
    status: AttendanceStatus | null,
    notes?: string
  ) => {
    if (!isIsoCalendarDate(date)) return;
    const cleanNotes = notes === undefined ? undefined : plainText(notes).slice(0, 2000);
    setDb((prev) => {
      const current = prev.attendanceRecords ?? [];
      const existing = current.find(
        (a) => a.studentId === activeStudent.id && a.date === date
      );

      if (status === null) {
        return {
          ...prev,
          attendanceRecords: current.filter(
            (a) => !(a.studentId === activeStudent.id && a.date === date)
          ),
          tests: useCase !== 'study' ? prev.tests : prev.tests.map((test) =>
            test.studentId === activeStudent.id &&
            test.kind !== 'review' &&
            test.date === date &&
            (test.status === 'missed' || test.status === 'holiday')
              ? { ...test, status: 'pending' as const, notes: '' }
              : test
          ),
        };
      }

      const attendanceRecords = existing
        ? current.map((a) =>
            a.id === existing.id
              ? { ...a, status, notes: cleanNotes ?? a.notes }
              : a
          )
        : [
            ...current,
            {
              id: `att-${activeStudent.id}-${date}-${Date.now()}`,
              studentId: activeStudent.id,
              date,
              status,
              notes: cleanNotes,
            },
          ];

      // Attendance is the source of truth for scheduled tests on the same date.
      // A later Present mark restores a missed/holiday test to pending, but never
      // overwrites a score already recorded by the student.
      const tests = useCase !== 'study' ? prev.tests : prev.tests.map((test) => {
        if (test.studentId !== activeStudent.id || test.kind === 'review' || test.date !== date || test.status === 'graded') {
          return test;
        }
        if (status === 'absent') {
          return { ...test, marksObtained: null, maxMarks: null, status: 'missed' as const, notes: 'Marked missed because attendance is Absent.' };
        }
        if (status === 'holiday') {
          return { ...test, marksObtained: null, maxMarks: null, status: 'holiday' as const, notes: 'Not conducted because attendance is Holiday.' };
        }
        if (status === 'present' && (test.status === 'missed' || test.status === 'holiday')) {
          return { ...test, status: 'pending' as const, notes: '' };
        }
        return test;
      });

      return {
        ...prev,
        attendanceRecords,
        tests,
      };
    });
  };

  const toggleCatchUpDone = (dayId: string) => {
    applyChange('Catch-up status updated', (prev) => {
      const day = resolveStudyDay(prev, dayId);
      return day ? { ...prev, studyDays: saveStudyDay(prev, { ...day, catchUpCompleted: !day.catchUpCompleted }) } : prev;
    });
  };

  const addStudyDays = (
    items: Array<Omit<StudyDayItem, 'id' | 'studentId' | 'source'>>
  ) => {
    if (items.length === 0) return;
    const batchTs = Date.now();
    const newDays: StudyDayItem[] = [];
    const newTests: TestRecord[] = [];

    items.forEach((item, index) => {
      const topic = plainText(item.topic).slice(0, 200);
      const subject = plainText(item.subject).slice(0, 100);
      if (!topic || !isIsoCalendarDate(item.date)) return;
      const uniqueSuffix = `${batchTs}-${index}-${Math.random().toString(36).slice(2, 6)}`;
      const newDayId = `day-${uniqueSuffix}`;
      newDays.push({
        ...item,
        topic, subject, notes: plainText(item.notes ?? '').slice(0, 2000),
        id: newDayId,
        studentId: activeStudent.id,
        day: item.day || getDayName(item.date),
        source: 'manual',
      });

      if (item.isTest) {
        newTests.push({
          id: `test-${uniqueSuffix}`,
          studentId: activeStudent.id,
          studyDayId: newDayId,
          kind: isReviewUseCase(useCase) ? 'review' : undefined,
          title: topic,
          subject,
          date: item.date,
          marksObtained: null,
          maxMarks: null,
          notes: '',
          status: 'pending',
          source: 'manual',
        });
      }
    });

    setDb((prev) => ({
      ...prev,
      studyDays: [...prev.studyDays, ...newDays],
      tests: [...prev.tests, ...newTests],
    }));
  };

  const deleteStudyDay = (dayId: string) => {
    applyChange('Session deleted', (prev) => {
      const day = resolveStudyDay(prev, dayId);
      if (!day) return prev;
      const studyDays = day.timetable
        ? saveStudyDay(prev, { ...day, subject: '', topic: '', notes: '', isTest: false, timetable: { ...day.timetable, skipped: true } })
        : prev.studyDays.filter((item) => item.id !== dayId || item.studentId !== activeStudent.id);
      return {
        ...prev, studyDays,
        tests: prev.tests.filter((test) => test.studyDayId !== dayId || test.studentId !== activeStudent.id),
      };
    });
  };

  const addManualTest = (payload: {
    title: string;
    kind?: TestRecord['kind'];
    syllabusChapterIds?: string[];
    revisionPlanId?: string;
    subject: string;
    date: string;
    marksObtained: number | null;
    maxMarks: number | null;
    notes: string;
  }) => {
    const title = plainText(payload.title).slice(0, 200);
    if (!title || !isIsoCalendarDate(payload.date)) return;
    const isGraded =
      payload.marksObtained !== null &&
      payload.maxMarks !== null &&
      Number.isFinite(payload.marksObtained) && Number.isFinite(payload.maxMarks) &&
      payload.maxMarks > 0 && payload.marksObtained >= 0 && payload.marksObtained <= payload.maxMarks;

    const newTest: TestRecord = {
      id: crypto.randomUUID(),
      studentId: activeStudent.id,
      title,
      kind: payload.kind,
      revisionPlanId: !payload.kind ? selectedRevisionPlan(payload.revisionPlanId)?.id : undefined,
      syllabusChapterIds: useCase === 'study' && !payload.kind && payload.syllabusChapterIds ? validTestLinks(payload.syllabusChapterIds) : undefined,
      subject: plainText(payload.subject).slice(0, 100),
      date: payload.date,
      marksObtained: isGraded ? payload.marksObtained : null,
      maxMarks: isGraded ? payload.maxMarks : null,
      notes: plainText(payload.notes).slice(0, 2000),
      status: isGraded ? 'graded' : 'pending',
      gradedAt: isGraded ? new Date().toISOString() : undefined,
      source: 'manual',
    };

    setDb((prev) => ({
      ...prev,
      tests: [...prev.tests, newTest],
    }));
  };

  const toggleReviewComplete = (id: string) => {
    applyChange('Entry status updated', (previous) => ({
      ...previous,
      tests: previous.tests.map((test) => test.id !== id || test.studentId !== activeStudent.id || test.marksObtained !== null
        ? test
        : { ...test, status: test.status === 'graded' ? 'pending' : 'graded' }),
    }));
  };

  const deleteTest = (testId: string) => {
    applyChange('Entry deleted', (prev) => {
      const deleted = prev.tests.find((test) => test.id === testId && test.studentId === activeStudent.id);
      if (!deleted) return prev;
      const tests = prev.tests.filter((test) => test !== deleted);
      const linkedDay = deleted.studyDayId;
      const studyDays = linkedDay && !tests.some((test) => test.studyDayId === linkedDay)
        ? prev.studyDays.map((day) => day.id === linkedDay ? { ...day, isTest: false } : day)
        : prev.studyDays;
      return { ...prev, tests, studyDays };
    });
  };

  const recordFocusSession: SchedulerContextValue['recordFocusSession'] = (
    subject,
    durationSeconds,
    mode,
    chapterId,
    revisionLink,
    metadata,
  ) => {
    const minimumSeconds = metadata?.interrupted ? 0 : 1;
    if (!Number.isInteger(durationSeconds) || durationSeconds < minimumSeconds ||
      (mode === 'timer' && durationSeconds > maxFocusSeconds)) return;
    const id = crypto.randomUUID();
    const completedAt = new Date().toISOString();
    const cleanNote = metadata?.note ? plainText(metadata.note).slice(0, 300) : '';
    const avoided = metadata?.avoidedDistractions
      ?.map((tag) => plainText(tag).slice(0, 28))
      .filter(Boolean);
    setDb((prev) => ({
      ...prev,
      focusSessions: [
        ...(prev.focusSessions ?? []),
        {
          id,
          mode,
          syllabusChapterId: activeStudent.syllabus?.chapters.some((chapter) => chapter.id === chapterId) ? chapterId : undefined,
          revisionLink: revisionLink && ownsRevision(prev, revisionLink.planId) && prev.revisionItems?.some((item) =>
            item.planId === revisionLink.planId && item.id === revisionLink.chapterId && !item.parentId) ? revisionLink : undefined,
          studentId: activeStudent.id,
          subject: plainText(subject),
          durationMinutes: durationSeconds / 60,
          durationSeconds,
          completedAt,
          ...(cleanNote ? { note: cleanNote } : {}),
          ...(metadata?.focusLockMode ? { focusLockMode: metadata.focusLockMode } : {}),
          ...(avoided?.length ? { avoidedDistractions: [...new Set(avoided)] } : {}),
          ...(typeof metadata?.distractionCount === 'number' && Number.isFinite(metadata.distractionCount)
            ? { distractionCount: Math.max(0, Math.round(metadata.distractionCount)) } : {}),
          ...(typeof metadata?.awaySeconds === 'number' && Number.isFinite(metadata.awaySeconds)
            ? { awaySeconds: Math.max(0, Math.round(metadata.awaySeconds)) } : {}),
          ...(metadata?.interrupted ? { interrupted: true } : {}),
        },
      ].reduceRight<FocusSession[]>((retained, session, index, list) => {
        if (session.syllabusChapterId || session.revisionLink || index >= list.length - 250) retained.push(session);
        return retained;
      }, []).reverse(),
    }));
    return id;
  };

  const saveFocusSessionDetails: SchedulerContextValue['saveFocusSessionDetails'] = (id, note, checkOff) => {
    setDb((previous) => {
      const session = previous.focusSessions?.find((entry) => entry.id === id && entry.studentId === activeStudent.id);
      if (!session) return previous;
      const cleanNote = plainText(note).slice(0, 300);
      const next = cleanNote ? { ...previous, focusSessions: previous.focusSessions?.map((entry) =>
        entry === session ? { ...entry, note: cleanNote } : entry) } : previous;
      if (!checkOff) return next;
      if ('topicId' in checkOff && session.syllabusChapterId) {
        return applyLinkedCompletion(next, session.studentId, { chapterId: session.syllabusChapterId, topicId: checkOff.topicId }, true, today);
      }
      if ('itemId' in checkOff && session.revisionLink) {
        const { planId, chapterId } = session.revisionLink;
        if (!ownsRevision(next, planId) || !next.revisionPlans?.some((plan) => plan.id === planId && !plan.archived)) return next;
        return { ...next, revisionItems: next.revisionItems?.map((item) =>
          item.selected && item.id === checkOff.itemId && item.planId === planId && (item.id === chapterId || item.parentId === chapterId)
            ? { ...item, [checkOff.round]: true } : item) };
      }
      return next;
    });
  };

  const deleteFocusSession = (id: string) => {
    setDb((previous) => ({
      ...previous,
      focusSessions: previous.focusSessions?.filter((session) => session.id !== id || session.studentId !== activeStudent.id),
    }));
  };

  const updateTimetable: SchedulerContextValue['updateTimetable'] = (update, undoMessage, undo) => {
    const mode = timetableModeFor(useCase);
    const read = (db: SchedulerDatabase) => timetableFor(db.students.find(({ id }) => id === activeStudent.id)?.timetable, mode);
    const write = (db: SchedulerDatabase, change: typeof update) => {
      const student = db.students.find(({ id }) => id === activeStudent.id);
      if (!student) return db;
      const saved = student.timetable ?? emptyTimetable;
      const prior = timetableFor(saved, mode);
      const schedule = change(prior);
      if (schedule === prior) return db;
      const timetable = mode === 'study'
        ? { ...schedule, workspaceSchedules: saved.workspaceSchedules }
        : { ...saved, workspaceSchedules: { ...saved.workspaceSchedules, [mode]: schedule } };
      return { ...db, students: db.students.map((entry) => entry === student ? { ...entry, timetable } : entry) };
    };
    applyChange(undoMessage, (previous) => write(previous, update), undo && ((before, after, current) =>
      write(current, (schedule) => undo(read(before), read(after), schedule))));
  };

  const updateSettings = (partial: Partial<AppSettings>) => {
    setDb((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  };

  const setThemePreference = (theme: 'light' | 'dark') => {
    setDb((previous) => previous.theme === theme ? previous : { ...previous, theme });
  };

  return (
    <SchedulerContext.Provider
      value={{
        db,
        activeStudent,
        studentStudyDays,
        studyDaysForDates,
        useCase, workspaceLabels, hasAcademicTracking, categories, subjectOptions, subjectStyle, changeCategory, setUseCase,
        studentAttendance,
        studentTests,
        syllabus, syllabusTests, updateSyllabus,
        revisionPlans, revisionItems, saveRevisionPlan, patchRevisionItems, archiveRevisionPlan, deleteRevisionPlan, linkRevisionTest, distributeRevision,
        importSyllabusPreset: (presetId, subjects, mode) => setDb((previous) => importSyllabusSubjects(previous, activeStudent.id, presetId, subjects, today, mode)), scheduleSyllabus, openSyllabusFocus,
        restoreSchoolSyllabusPreset: () => setDb((previous) => applyProfileSyllabusPreset(previous, activeStudent.id, today, 'restore')),
        focusRequest: useCase === 'study' && focusRequest?.studentId === activeStudent.id ? focusRequest : undefined,
        clearFocusRequest,
        studentFocusSessions,
        plannerModes,
        setPlannerModes,
        applyAiDrafts, addTodo, updateTodo, updateStudyDay, updateTest, updateArchive,
        moveTodos, moveStudyDays, undoNotice, dismissUndo, workspaceGeneration, restoreWorkspace,
        toggleTodo,
        deleteTodo,
        today,
        activeView,
        setActiveView: navigateToView,
        isViewAvailable,
        attendanceFilter,
        openAttendanceFiltered,
        switchStudent,
        addStudent,
        updateStudentProfile,
        resetCurrentPlanner,
        createNewPlanner,
        reactivatePlanner,
        deleteArchivedPlanner,
        removeStudent,
        toggleTaskStatus,
        setAttendance,
        toggleCatchUpDone,
        addStudyDays,
        deleteStudyDay,
        addManualTest,
        deleteTest,
        toggleReviewComplete,
        recordFocusSession,
        saveFocusSessionDetails,
        deleteFocusSession,
        updateTimetable,
        updateSettings,
        isolated: workspace.isolated,
        resetAllData: workspace.resetAllData && (() => {
          db.students.forEach(clearTimer);
          workspace.resetAllData?.();
        }),
        cloudStatus: workspace.status,
        cloudSyncState: workspace.syncState,
        retryCloudSync: workspace.retry,
        syncWorkspace: workspace.sync,
        importLocalData: workspace.importLocalData,
        setThemePreference,
      }}
    >
      {children}
    </SchedulerContext.Provider>
  );
}

export function useScheduler() {
  const ctx = useContext(SchedulerContext);
  if (!ctx) throw new Error('useScheduler must be used inside SchedulerProvider');
  return ctx;
}
