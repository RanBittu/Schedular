export type TaskCompletionStatus = 'pending' | 'completed' | 'incomplete' | 'holiday';

export type AttendanceStatus = 'present' | 'absent' | 'holiday';

export type ActiveView =
  | 'dashboard'
  | 'planner'
  | 'todos'
  | 'focus'
  | 'attendance'
  | 'tests'
  | 'settings'
  | 'guide';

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
  defaultFor?: UseCase;
}

export interface StudentProfile {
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
  needsFirstPdfImport?: boolean;
  batch?: string;
  school?: string;
  plannerName?: string;
  archivedPlanners?: ArchivedPlannerSummary[];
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
  source: 'pdf' | 'manual' | 'seed';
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
  studyDayId?: string; // Links back to StudyDayItem if synced from PDF/planner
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

export interface ParsedScheduleRow {
  tempId: string;
  date: string;
  day: string;
  subject: string;
  topic: string;
  is_test: boolean;
}

export interface AppSettings {
  geminiApiKey: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  pomodoroMinutes: number;
  pomodoroSeconds?: number;
  deepWorkMinutes: number;
  ai?: AiPreference;
  aiKeys?: Partial<Record<AiProvider, string>>;
  localAiEndpoint?: string;
}

export interface FocusSession {
  id: string;
  studentId: string;
  subject: SubjectName;
  durationMinutes: number;
  durationSeconds?: number;
  completedAt: string;
}

export interface SchedulerDatabase {
  students: StudentProfile[];
  activeStudentId: string;
  studyDays: StudyDayItem[];
  attendanceRecords: AttendanceRecord[];
  tests: TestRecord[];
  focusSessions?: FocusSession[];
  todos?: TodoItem[];
  userSubjects?: Record<string, SubjectCategory[]>;
  theme?: 'light' | 'dark';
  settings: AppSettings;
}

export type PlannerMode = 'planner' | 'todos';
export type TodoPriority = 'High' | 'Medium' | 'Low';

export interface TodoItem {
  id: string;
  studentId: string;
  title: string;
  subject: string;
  priority: TodoPriority;
  dueDate: string;
  date: string;
  completed: boolean;
}

export type AiProvider = 'gemini' | 'openai' | 'anthropic' | 'openrouter' | 'custom';

export interface AiPreference {
  provider: AiProvider;
  model: string;
  endpoint?: string;
}
