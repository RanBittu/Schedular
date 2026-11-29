import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  ActiveView,
  AppSettings,
  ArchivedPlannerSummary,
  AttendanceRecord,
  AttendanceStatus,
  ParsedScheduleRow,
  SchedulerDatabase,
  StudentProfile,
  StudyDayItem,
  TaskCompletionStatus,
  TestRecord,
  FocusSession,
  PlannerMode,
  TodoItem,
  SubjectCategory,
  UseCase,
} from '@/types/scheduler';
import { canImportPdf, defaultPlannerModes, getUseCase, isWorkspaceViewAvailable, workspaceModes } from '@/services/workspaceModes';
import { getSubjectCatalog, getWorkspaceCategories, restoreSubjectDefaults, subjectKey, updateSubjectCatalog, type SubjectAction } from '@/services/subjectCategories';
import { maxFocusSeconds } from '@/services/focusTime';
import { getSubjectBadgeStyle } from '@/utils/gradeUtils';
import { plainText } from '@/utils/plainText';
import { addDays, getDayName, isIsoCalendarDate, toIsoDate } from '@/utils/dateUtils';

type NewStudent = Pick<StudentProfile, 'name' | 'grade'> & {
  email?: string;
  useCase: UseCase;
  plannerModes: PlannerMode[];
};

interface SchedulerContextValue {
  db: SchedulerDatabase;
  activeStudent: StudentProfile;
  studentStudyDays: StudyDayItem[];
  useCase: UseCase;
  workspaceLabels: (typeof workspaceModes)[UseCase];
  pdfEnabled: boolean;
  categories: SubjectCategory[];
  subjectOptions: string[];
  subjectStyle: (name: string) => ReturnType<typeof getSubjectBadgeStyle>;
  changeCategory: (action: SubjectAction) => void;
  setUseCase: (mode: UseCase) => void;
  studentAttendance: AttendanceRecord[];
  studentTests: TestRecord[];
  studentFocusSessions: FocusSession[];
  plannerModes: PlannerMode[];
  setPlannerModes: (modes: PlannerMode[]) => void;
  addTodo: (todo: Omit<TodoItem, 'id' | 'studentId' | 'completed' | 'date'>) => void;
  toggleTodo: (id: string) => void;
  deleteTodo: (id: string) => void;
  today: string;
  activeView: ActiveView;
  setActiveView: (view: ActiveView) => void;
  attendanceFilter: 'all' | 'present' | 'absent';
  openAttendanceFiltered: (filter: 'present' | 'absent') => void;
  globalSearch: string;
  setGlobalSearch: (query: string) => void;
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
        | 'academicPdf'
        | 'targetAttendance'
        | 'targetScore'
        | 'targetExam'
        | 'batch'
        | 'school'
        | 'plannerName'
        | 'plannerModes'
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
  importScheduleRows: (rows: ParsedScheduleRow[], source?: 'pdf' | 'manual') => { addedDays: number; addedTests: number; skippedDays: number };
  upsertTestScore: (
    testId: string,
    marksObtained: number,
    maxMarks: number,
    notes: string
  ) => void;
  markTestNotConducted: (testId: string, notes?: string) => void;
  addManualTest: (payload: {
    title: string;
    kind?: TestRecord['kind'];
    subject: string;
    date: string;
    marksObtained: number | null;
    maxMarks: number | null;
    notes: string;
  }) => void;
  deleteTest: (testId: string) => void;
  toggleReviewComplete: (id: string) => void;
  recordFocusSession: (subject: string, durationSeconds: number) => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  resetAllData?: () => void;
  skipFirstPdfImport: () => void;
  cloudStatus?: string;
  retryCloudSync?: () => void;
  syncWorkspace?: () => Promise<boolean>;
  importLocalData?: () => void;
  setThemePreference: (theme: 'light' | 'dark') => void;
}

const SchedulerContext = createContext<SchedulerContextValue | null>(null);

const DEFAULT_PLANNER_MODES: PlannerMode[] = ['planner'];

function rollOverTodos(db: SchedulerDatabase, today: string): SchedulerDatabase {
  if (!db.todos?.some((todo) => !todo.completed && todo.date < today)) return db;
  return {
    ...db,
    todos: db.todos.map((todo) => !todo.completed && todo.date < today ? { ...todo, date: today } : todo),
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
    studyDaysCount: studyDays.length,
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
  setDb: (update: (previous: SchedulerDatabase) => SchedulerDatabase) => void;
  resetAllData?: () => void;
  status?: string;
  retry?: () => void;
  sync?: () => Promise<boolean>;
  importLocalData?: () => void;
}

export function SchedulerProvider({ children, workspace }: { children: React.ReactNode; workspace: WorkspaceState }) {
  const { db, setDb } = workspace;
  const [requestedView, setActiveView] = useState<ActiveView>('dashboard');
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
    if (db.todos?.some((todo) => !todo.completed && todo.date < today)) {
      setDb((previous) => rollOverTodos(previous, today));
    }
  }, [db.todos, setDb, today]);
  const [attendanceFilter, setAttendanceFilter] = useState<'all' | 'present' | 'absent'>('all');
  const [globalSearch, setGlobalSearch] = useState('');
  const activeStudent = useMemo(
    () => db.students.find((s) => s.id === db.activeStudentId) ?? db.students[0],
    [db.students, db.activeStudentId]
  );

  const studentStudyDays = useMemo(
    () =>
      db.studyDays
        .filter((d) => d.studentId === activeStudent.id)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [db.studyDays, activeStudent.id]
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
  const pdfEnabled = canImportPdf(activeStudent);
  const categories = useMemo(() => getWorkspaceCategories(db, activeStudent.id, useCase), [db, activeStudent.id, useCase]);
  const subjectOptions = useMemo(() => categories.filter(({ active }) => active).map(({ name }) => name), [categories]);
  const subjectStyle = (name: string) => getSubjectBadgeStyle(name, categories.find((item) => subjectKey(item.name) === subjectKey(name))?.color);
  const changeCategory = (action: SubjectAction) => setDb((previous) => updateSubjectCatalog(previous, activeStudent.id, useCase, action));
  const setUseCase = (mode: UseCase) => {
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
        userSubjects: { ...previous.userSubjects, [student.id]: categoryModes.includes(mode) ? catalog : restoreSubjectDefaults(catalog, mode, false) },
      };
    });
  };
  const plannerModes = activeStudent.plannerModes?.length
    ? activeStudent.plannerModes
    : DEFAULT_PLANNER_MODES;
  const activeView = isWorkspaceViewAvailable(requestedView, useCase, plannerModes, pdfEnabled)
    ? requestedView
    : 'dashboard';

  const setPlannerModes = (modes: PlannerMode[]) => {
    if (!modes.length) return;
    setDb((previous) => ({
      ...previous,
      students: previous.students.map((student) =>
        student.id === activeStudent.id ? { ...student, plannerModes: modes, needsFirstPdfImport: false } : student
      ),
    }));
    if ((activeView === 'planner' || activeView === 'todos') && !modes.includes(activeView)) {
      setActiveView('dashboard');
    }
  };

  const addTodo = (input: Omit<TodoItem, 'id' | 'studentId' | 'completed' | 'date'>) => {
    const title = plainText(input.title);
    if (!title || !input.dueDate) return;
    const todo: TodoItem = {
      ...input,
      subject: plainText(input.subject),
      id: crypto.randomUUID(),
      studentId: activeStudent.id,
      title,
      date: input.dueDate < today ? today : input.dueDate,
      completed: false,
    };
    setDb((previous) => ({ ...previous, todos: [...(previous.todos ?? []), todo] }));
  };

  const toggleTodo = (id: string) => {
    setDb((previous) => ({
      ...previous,
      todos: previous.todos?.map((todo) =>
        todo.id === id && todo.studentId === activeStudent.id ? { ...todo, completed: !todo.completed } : todo
      ),
    }));
  };

  const deleteTodo = (id: string) => {
    setDb((previous) => ({
      ...previous,
      todos: previous.todos?.filter((todo) => todo.id !== id || todo.studentId !== activeStudent.id),
    }));
  };

  const navigateToView = (view: ActiveView) => {
    if (view === 'attendance') setAttendanceFilter('all');
    setActiveView(view);
  };

  const openAttendanceFiltered = (filter: 'present' | 'absent') => {
    setAttendanceFilter(filter);
    setActiveView('attendance');
  };

  const switchStudent = (studentId: string) => {
    setDb((prev) => ({ ...prev, activeStudentId: studentId }));
  };

  const addStudent = ({ name, grade, email, useCase, plannerModes }: NewStudent) => {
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
      grade: plainText(grade) || (useCase === 'study' ? 'Class 10' : ''),
      useCase,
      plannerModes,
      email: plainText(email ?? '') || `${cleanName.toLowerCase().replace(/\s+/g, '.')}@scheduler.edu`,
      initials: initials || 'ST',
      avatarBg: AVATAR_PALETTE[db.students.length % AVATAR_PALETTE.length],
      targetAttendance: 85,
    };

    setDb((prev) => ({
      ...prev,
      students: [...prev.students, newStudent],
      activeStudentId: newStudent.id,
    }));
  };

  const removeStudent = (studentId: string) => {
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
        | 'academicPdf'
        | 'targetAttendance'
        | 'targetScore'
        | 'targetExam'
        | 'batch'
        | 'school'
        | 'plannerName'
        | 'plannerModes'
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
    setDb((prev) => ({
      ...prev,
      studyDays: prev.studyDays.map((day) => {
        if (day.id !== dayId) return day;
        return {
          ...day,
          status,
          // Reset catch-up completion whenever newly marked incomplete
          catchUpCompleted: status === 'incomplete' ? false : day.catchUpCompleted,
        };
      }),
    }));
  };

  const setAttendance = (
    date: string,
    status: AttendanceStatus | null,
    notes?: string
  ) => {
    if (!date) return;
    const cleanNotes = notes === undefined ? undefined : plainText(notes);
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
    setDb((prev) => ({
      ...prev,
      studyDays: prev.studyDays.map((day) =>
        day.id === dayId ? { ...day, catchUpCompleted: !day.catchUpCompleted } : day
      ),
    }));
  };

  const addStudyDays = (
    items: Array<Omit<StudyDayItem, 'id' | 'studentId' | 'source'>>
  ) => {
    if (items.length === 0) return;
    const batchTs = Date.now();
    const newDays: StudyDayItem[] = [];
    const newTests: TestRecord[] = [];

    items.forEach((item, index) => {
      const topic = plainText(item.topic);
      const subject = plainText(item.subject);
      if (!topic || !isIsoCalendarDate(item.date)) return;
      const uniqueSuffix = `${batchTs}-${index}-${Math.random().toString(36).slice(2, 6)}`;
      const newDayId = `day-${uniqueSuffix}`;
      newDays.push({
        ...item,
        topic, subject,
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
          kind: useCase === 'work' || useCase === 'custom' ? 'review' : undefined,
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
    setDb((prev) => ({
      ...prev,
      studyDays: prev.studyDays.filter((d) => d.id !== dayId),
      tests: prev.tests.filter((t) => t.studyDayId !== dayId),
    }));
  };

  const importScheduleRows = (rows: ParsedScheduleRow[], source: 'pdf' | 'manual' = 'pdf') => {
    const addedStudyDays: StudyDayItem[] = [];
    const addedTests: TestRecord[] = [];
    const entryKey = (date: string, subject: string, topic: string) =>
      JSON.stringify([date, plainText(subject).replace(/\s+/g, ' ').toLowerCase(),
        plainText(topic).replace(/\s+/g, ' ').toLowerCase()]);
    const existing = new Set(studentStudyDays.map(({ date, subject, topic }) => entryKey(date, subject, topic)));
    const attendanceByDate = new Map(studentAttendance.map(({ date, status }) => [date, status]));

    for (const row of rows) {
      const subject = plainText(row.subject);
      const topic = plainText(row.topic);
      if (!subject || !topic || !isIsoCalendarDate(row.date)) continue;
      const key = entryKey(row.date, subject, topic);
      if (existing.has(key)) continue;
      existing.add(key);
      const dayId = crypto.randomUUID();
      addedStudyDays.push({
        id: dayId,
        studentId: activeStudent.id,
        date: row.date,
        day: getDayName(row.date),
        subject,
        topic,
        isTest: row.is_test,
        status: 'pending',
        source,
      });

      if (row.is_test) {
        const attendance = attendanceByDate.get(row.date);
        addedTests.push({
          id: crypto.randomUUID(),
          studentId: activeStudent.id,
          studyDayId: dayId,
          title: topic,
          subject,
          date: row.date,
          marksObtained: null,
          maxMarks: null,
          notes: attendance === 'absent' ? 'Marked missed because attendance is Absent.'
            : attendance === 'holiday' ? 'Not conducted because attendance is Holiday.' : '',
          status: attendance === 'absent' ? 'missed' : attendance === 'holiday' ? 'holiday' : 'pending',
          source,
        });
      }
    }

    if (addedStudyDays.length) setDb((prev) => ({
      ...prev,
      students: prev.students.map((student) => student.id === activeStudent.id && student.needsFirstPdfImport
        ? { ...student, needsFirstPdfImport: false }
        : student),
      studyDays: [...prev.studyDays, ...addedStudyDays],
      tests: [...prev.tests, ...addedTests],
    }));

    return { addedDays: addedStudyDays.length, addedTests: addedTests.length, skippedDays: rows.length - addedStudyDays.length };
  };

  const upsertTestScore = (
    testId: string,
    marksObtained: number,
    maxMarks: number,
    notes: string
  ) => {
    setDb((prev) => ({
      ...prev,
      tests: prev.tests.map((test) =>
        test.id === testId
          ? {
              ...test,
              marksObtained,
              maxMarks,
              notes: plainText(notes),
              status: 'graded',
            }
          : test
      ),
    }));
  };

  const markTestNotConducted = (testId: string, notes?: string) => {
    setDb((prev) => ({
      ...prev,
      tests: prev.tests.map((test) =>
        test.id === testId
          ? {
              ...test,
              marksObtained: null,
              maxMarks: null,
              notes: notes === undefined ? test.notes : plainText(notes),
              status: 'not_conducted',
            }
          : test
      ),
    }));
  };

  const addManualTest = (payload: {
    title: string;
    kind?: TestRecord['kind'];
    subject: string;
    date: string;
    marksObtained: number | null;
    maxMarks: number | null;
    notes: string;
  }) => {
    const title = plainText(payload.title);
    if (!title || !isIsoCalendarDate(payload.date)) return;
    const isGraded =
      payload.marksObtained !== null &&
      payload.maxMarks !== null &&
      payload.maxMarks > 0;

    const newTest: TestRecord = {
      id: `manual-test-${Date.now()}`,
      studentId: activeStudent.id,
      title,
      kind: payload.kind,
      subject: plainText(payload.subject),
      date: payload.date,
      marksObtained: isGraded ? payload.marksObtained : null,
      maxMarks: isGraded ? payload.maxMarks : null,
      notes: plainText(payload.notes),
      status: isGraded ? 'graded' : 'pending',
      source: 'manual',
    };

    setDb((prev) => ({
      ...prev,
      tests: [...prev.tests, newTest],
    }));
  };

  const toggleReviewComplete = (id: string) => {
    setDb((previous) => ({
      ...previous,
      tests: previous.tests.map((test) => test.id !== id || test.studentId !== activeStudent.id || test.marksObtained !== null
        ? test
        : { ...test, status: test.status === 'graded' ? 'pending' : 'graded' }),
    }));
  };

  const deleteTest = (testId: string) => {
    setDb((prev) => {
      const deleted = prev.tests.find((test) => test.id === testId);
      if (!deleted) return prev;
      const tests = prev.tests.filter((test) => test.id !== testId);
      const linkedDay = deleted.studyDayId;
      const studyDays = linkedDay && !tests.some((test) => test.studyDayId === linkedDay)
        ? prev.studyDays.map((day) => day.id === linkedDay ? { ...day, isTest: false } : day)
        : prev.studyDays;
      return { ...prev, tests, studyDays };
    });
  };

  const recordFocusSession = (subject: string, durationSeconds: number) => {
    if (!Number.isInteger(durationSeconds) || durationSeconds < 1 || durationSeconds > maxFocusSeconds) return;
    setDb((prev) => ({
      ...prev,
      focusSessions: [
        ...(prev.focusSessions ?? []),
        {
          id: `focus-${activeStudent.id}-${Date.now()}`,
          studentId: activeStudent.id,
          subject: plainText(subject),
          durationMinutes: durationSeconds / 60,
          durationSeconds,
          completedAt: new Date().toISOString(),
        },
      ].slice(-250),
    }));
  };

  const updateSettings = (partial: Partial<AppSettings>) => {
    setDb((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  };

  const skipFirstPdfImport = () => {
    setDb((prev) => ({
      ...prev,
      students: prev.students.map((student) => student.id === activeStudent.id
        ? { ...student, needsFirstPdfImport: false }
        : student),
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
        useCase, workspaceLabels, pdfEnabled, categories, subjectOptions, subjectStyle, changeCategory, setUseCase,
        studentAttendance,
        studentTests,
        studentFocusSessions,
        plannerModes,
        setPlannerModes,
        addTodo,
        toggleTodo,
        deleteTodo,
        today,
        activeView,
        setActiveView: navigateToView,
        attendanceFilter,
        openAttendanceFiltered,
        globalSearch,
        setGlobalSearch,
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
        importScheduleRows,
        upsertTestScore,
        markTestNotConducted,
        addManualTest,
        deleteTest,
        toggleReviewComplete,
        recordFocusSession,
        updateSettings,
        resetAllData: workspace.resetAllData,
        skipFirstPdfImport,
        cloudStatus: workspace.status,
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
