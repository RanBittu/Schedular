import type { RevisionItem, RevisionLink, RevisionPlan } from './revision';
import type { Syllabus, SyllabusLink } from './syllabus';
import type { TimetableMode, WeeklyTimetable } from './timetable';

export type TaskCompletionStatus = 'pending' | 'completed' | 'incomplete' | 'holiday';

export type AttendanceStatus = 'present' | 'absent' | 'holiday';

export type ActiveView =
  | 'dashboard'
  | 'planner'
  | 'todos'
  | 'focus'
  | 'timetable'
  | 'syllabus'
  | 'attendance'
  | 'tests'
  | 'settings'
  | 'guide';

export type OptionalWorkspaceView = 'syllabus' | 'timetable' | 'focus' | 'attendance' | 'tests';
export type MobileShortcut = Exclude<ActiveView, 'settings'>;

export type SubjectName =
  | 'Maths'
  | 'Science'
  | 'Social Science'
  | 'English'
  | 'Hindi'
  | string;

export interface ArchivedPlannerSummary {
  id: string;
  name: string;
  archivedAt: string;
  modes?: PlannerMode[];
  studyDaysCount: number;
  testsCount: number;
  /** Kept with the archive so a planner can be restored without losing history. */
  snapshot?: {
    studyDays: StudyDayItem[];
    attendanceRecords: AttendanceRecord[];
    tests: TestRecord[];
  };
}

export type UseCase = 'study' | 'work' | 'personal' | 'custom';

export interface SubjectCategory {
  id: string;
  name: string;
  color: string;
  active: boolean;
  code?: string;
  language?: boolean;
  defaultFor?: UseCase;
}

export interface Class10CoursePreferences {
  class10HindiCourse?: 'a' | 'b';
  class10EnglishCourse?: 'language-literature' | 'communicative';
}

export interface SyllabusPresetPreferences extends Class10CoursePreferences {
  presetSubjectSelections?: Record<string, string[]>;
}

export interface StudentProfile extends SyllabusPresetPreferences {
  id: string;
  name: string;
  grade: string;
  email: string;
  initials: string;
  avatarBg: string;
  /** Illustrated ID, browser-local image, or private Storage object path. */
  avatar?: string | null;
  useCase?: UseCase;
  categoryModes?: UseCase[];
  academicPdf?: boolean;
  targetAttendance: number;
  targetScore?: number;
  targetExam?: string;
  plannerModes?: PlannerMode[];
  hiddenWorkspaceViews?: OptionalWorkspaceView[];
  mobileShortcuts?: MobileShortcut[];
  batch?: string;
  school?: string;
  plannerName?: string;
  archivedPlanners?: ArchivedPlannerSummary[];
  timetable?: WeeklyTimetable;
  syllabus?: Syllabus;
}

export interface TimetableOccurrence {
  mode: TimetableMode;
  rowId: string;
  date: string;
  start: string;
  end: string;
  skipped?: boolean;
  overrides?: Array<'subject' | 'topic' | 'date' | 'notes'>;
}

export interface StudyDayItem {
  id: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  day: string; // e.g., Monday
  subject: SubjectName;
  topic: string;
  isTest: boolean;
  status: TaskCompletionStatus;
  catchUpCompleted?: boolean;
  notes?: string;
  source: 'pdf' | 'manual' | 'seed' | 'timetable';
  timetable?: TimetableOccurrence;
  syllabusLink?: SyllabusLink;
  revisionTarget?: RevisionLink;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  notes?: string;
}

export interface TestRecord {
  id: string;
  studentId: string;
  studyDayId?: string; // Linked planner session
  syllabusChapterIds?: string[];
  revisionPlanId?: string;
  gradedAt?: string;
  priority?: TodoPriority;
  kind?: 'review'; // Existing or untagged records are assessments.
  title: string;
  subject: SubjectName;
  date: string; // YYYY-MM-DD
  marksObtained: number | null;
  maxMarks: number | null;
  notes?: string;
  status: 'pending' | 'graded' | 'not_conducted' | 'missed' | 'holiday';
  source: 'pdf' | 'manual';
}

export interface AppSettings {
  pomodoroMinutes: number;
  pomodoroSeconds?: number;
  focusMuted?: boolean;
  focusGraceSeconds?: 5 | 10 | 20 | 30;
  focusNoPause?: boolean;
  focusRingtoneSeconds?: number;
  deepWorkMinutes: number;
  todoRollover?: boolean;
  pomodoroCycle?: boolean;
  shortBreakMinutes?: number;
  longBreakMinutes?: number;
  sessionsPerLongBreak?: number;
  browserNotifications?: boolean;
  focusLockDefaultEnabled?: boolean;
  focusLockDefaultMode?: FocusLockMode;
}

export type FocusMode = 'timer' | 'stopwatch';
export type FocusLockMode = 'accountability' | 'strict';

export interface FocusSession {
  mode?: FocusMode;
  id: string;
  studentId: string;
  subject: SubjectName;
  syllabusChapterId?: string;
  revisionLink?: RevisionLink;
  durationMinutes: number;
  durationSeconds?: number;
  completedAt: string;
  note?: string;
  focusLockMode?: FocusLockMode;
  avoidedDistractions?: string[];
  distractionCount?: number;
  awaySeconds?: number;
  interrupted?: boolean;
}

export interface SchedulerDatabase {
  students: StudentProfile[];
  activeStudentId: string;
  studyDays: StudyDayItem[];
  attendanceRecords: AttendanceRecord[];
  tests: TestRecord[];
  focusSessions?: FocusSession[];
  revisionPlans?: RevisionPlan[];
  revisionItems?: RevisionItem[];
  todos?: TodoItem[];
  userSubjects?: Record<string, SubjectCategory[]>;
  theme?: 'light' | 'dark';
  settings: AppSettings;
}

export type PlannerMode = 'planner' | 'todos';
export type TodoPriority = 'High' | 'Medium' | 'Low';

export type TodoRecurrence =
  | { kind: 'daily' | 'weekdays' | 'weekly' }
  | { kind: 'custom'; weekdays: number[] };

export interface TodoItem {
  recurrence?: TodoRecurrence;
  seriesId?: string;
  skipped?: boolean;
  syllabusLink?: SyllabusLink;
  revisionTarget?: RevisionLink;
  id: string;
  studentId: string;
  title: string;
  subject: string;
  priority: TodoPriority;
  dueDate: string;
  date: string;
  completed: boolean;
}
