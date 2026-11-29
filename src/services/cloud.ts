import { createClient } from '@supabase/supabase-js';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { defaultPreference } from '@/services/ai';
import { defaultSettings } from '@/services/workspaceDefaults';
import type { AppSettings, ArchivedPlannerSummary, AttendanceRecord, FocusSession, SchedulerDatabase, StudentProfile, StudyDayItem, TestRecord, TodoItem } from '@/types/scheduler';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
export const authStorageKey = url ? `sb-${new URL(url).hostname.split('.')[0]}-auth-token` : undefined;
export const supabase = url && key ? createClient(url, key, {
  auth: { flowType: 'pkce', storageKey: authStorageKey },
}) : undefined;

const tableNames = ['student_profiles', 'planners', 'daily_tasks', 'attendance', 'tests', 'todos', 'focus_sessions'] as const;
type Table = typeof tableNames[number];
type Row = Record<string, unknown>;
type Tables = Record<Table, Record<string, Row>>;
export type Workspace = Tables & { revision: number; profile: Row };
export type Patch = Partial<Record<Table, Record<string, Row | null>>> & { profile?: Row };

function emptyTables(): Tables {
  return { student_profiles: {}, planners: {}, daily_tasks: {}, attendance: {}, tests: {}, todos: {}, focus_sessions: {} };
}

function put(table: Tables[Table], key: string, row: Row) {
  Object.defineProperty(table, key, { value: row, enumerable: true, configurable: true, writable: true });
}

function plannerFlags(modes: StudentProfile['plannerModes'] = ['planner']) {
  return { hasDailyPlanner: modes.includes('planner'), hasTodoList: modes.includes('todos') };
}

function publicSettings(settings: AppSettings) {
  return {
    ai: settings.ai ?? defaultPreference,
    pomodoroMinutes: settings.pomodoroMinutes,
    deepWorkMinutes: settings.deepWorkMinutes,
  };
}

export function encodeWorkspace(db: SchedulerDatabase | null): Workspace {
  const tables = emptyTables();
  if (!db) return { ...tables, revision: 0, profile: {} };
  const studentOrder: string[] = [];
  for (const student of db.students) {
    studentOrder.push(student.id);
    const { archivedPlanners, plannerName, ...profile } = student;
    put(tables.student_profiles, student.id, { ...profile, ...plannerFlags(profile.plannerModes) });
    const plannerId = `active:${student.id}`;
    put(tables.planners, plannerId, {
      studentId: student.id, name: plannerName ?? null, term: student.batch, status: 'active',
    });
    const addPlannerRecords = (
      id: string,
      days: StudyDayItem[],
      attendance: AttendanceRecord[],
      tests: TestRecord[],
    ) => {
      days.forEach((day) => put(tables.daily_tasks, JSON.stringify([id, day.id]), { ...day, plannerId: id }));
      attendance.forEach((record) => put(tables.attendance, JSON.stringify([id, record.id]), { ...record, plannerId: id }));
      tests.forEach((test) => put(tables.tests, JSON.stringify([id, test.id]), { ...test, plannerId: id }));
    };
    addPlannerRecords(
      plannerId,
      db.studyDays.filter((day) => day.studentId === student.id),
      db.attendanceRecords.filter((record) => record.studentId === student.id),
      db.tests.filter((test) => test.studentId === student.id),
    );
    for (const [position, archive] of (archivedPlanners ?? []).entries()) {
      const id = `archive:${JSON.stringify([student.id, archive.id])}`;
      const { snapshot, ...summary } = archive;
      put(tables.planners, id, {
        ...summary, studentId: student.id, term: student.batch, status: 'archived', position, hasSnapshot: Boolean(snapshot),
      });
      if (snapshot) addPlannerRecords(id, snapshot.studyDays, snapshot.attendanceRecords, snapshot.tests);
    }
  }
  for (const todo of db.todos ?? []) put(tables.todos, todo.id, { ...todo });
  for (const session of db.focusSessions ?? []) put(tables.focus_sessions, session.id, { ...session });
  const active = db.students.find((student) => student.id === db.activeStudentId) ?? db.students[0];
  return {
    ...tables,
    revision: 0,
    profile: {
      studentOrder, activeStudentId: db.activeStudentId, studentName: active?.name ?? null,
      grade: active?.grade ?? null, targetExam: active?.targetExam ?? null, school: active?.school ?? null,
      plannerModes: active?.plannerModes ?? ['planner'], ...plannerFlags(active?.plannerModes), theme: db.theme ?? null,
      settings: publicSettings(db.settings),
    },
  };
}

export function decodeWorkspace(workspace: Workspace): SchedulerDatabase | null {
  const { profile } = workspace;
  const declaredOrder = Array.isArray(profile.studentOrder) ? profile.studentOrder : [];
  const order = [...new Set([...declaredOrder, ...Object.keys(workspace.student_profiles)])];
  const studyDays: StudyDayItem[] = [];
  const attendanceRecords: AttendanceRecord[] = [];
  const tests: TestRecord[] = [];
  const byPlanner = <T,>(rows: Record<string, Row>, plannerId: string) =>
    Object.values(rows).filter((row) => row.plannerId === plannerId).map(({ plannerId: _plannerId, ...row }) => row as T);
  const students = order.flatMap((id): StudentProfile[] => {
    if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(workspace.student_profiles, id)) return [];
    const { hasDailyPlanner, hasTodoList, ...data } = workspace.student_profiles[id];
    const student = data as unknown as StudentProfile;
    const modes: NonNullable<StudentProfile['plannerModes']> = [];
    if (hasDailyPlanner === true) modes.push('planner');
    if (hasTodoList === true) modes.push('todos');
    // Older clients can still change plannerModes while leaving the top-level flags untouched.
    const plannerModes = student.plannerModes?.length ? student.plannerModes : modes.length ? modes : ['planner'] as const;
    const plannerId = `active:${id}`;
    const planner = workspace.planners[plannerId];
    studyDays.push(...byPlanner<StudyDayItem>(workspace.daily_tasks, plannerId));
    attendanceRecords.push(...byPlanner<AttendanceRecord>(workspace.attendance, plannerId));
    tests.push(...byPlanner<TestRecord>(workspace.tests, plannerId));
    const archivedPlanners = Object.entries(workspace.planners)
      .filter(([, row]) => row.status === 'archived' && row.studentId === id)
      .sort(([, left], [, right]) => Number(left.position) - Number(right.position))
      .map(([archiveId, row]): ArchivedPlannerSummary => ({
        id: row.id as string,
        name: row.name as string,
        archivedAt: row.archivedAt as string,
        modes: row.modes as StudentProfile['plannerModes'],
        studyDaysCount: Number(row.studyDaysCount),
        testsCount: Number(row.testsCount),
        snapshot: row.hasSnapshot ? {
          studyDays: byPlanner<StudyDayItem>(workspace.daily_tasks, archiveId),
          attendanceRecords: byPlanner<AttendanceRecord>(workspace.attendance, archiveId),
          tests: byPlanner<TestRecord>(workspace.tests, archiveId),
        } : undefined,
      }));
    return [{ ...student, plannerModes: [...plannerModes], plannerName: (planner?.name as string | null) ?? undefined, archivedPlanners }];
  });
  if (!students.length) return null;
  const activeStudentId = students.find((student) => student.id === profile.activeStudentId)?.id ?? students[0].id;
  return {
    students, activeStudentId, studyDays, attendanceRecords, tests,
    todos: Object.values(workspace.todos) as unknown as TodoItem[],
    focusSessions: (Object.values(workspace.focus_sessions) as unknown as FocusSession[]).sort((a, b) => a.completedAt.localeCompare(b.completedAt)),
    settings: { ...defaultSettings, ...(profile.settings as Partial<AppSettings> | undefined) },
    theme: profile.theme === 'dark' || profile.theme === 'light' ? profile.theme : undefined,
  };
}

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, entry]) => [key, canonical(entry)]));
}

const same = (left: unknown, right: unknown) => JSON.stringify(canonical(left)) === JSON.stringify(canonical(right));

export function diffWorkspace(before: Workspace, after: Workspace): Patch {
  const patch: Patch = {};
  const profile = Object.fromEntries(Object.entries(after.profile).filter(([key, value]) => !same(before.profile[key], value)));
  if (Object.keys(profile).length) patch.profile = profile;
  for (const table of tableNames) {
    const changed = Object.fromEntries([...new Set([...Object.keys(before[table]), ...Object.keys(after[table])])]
      .filter((key) => !same(before[table][key], after[table][key]))
      .map((key) => [key, after[table][key] ?? null]));
    if (Object.keys(changed).length) patch[table] = changed;
  }
  return patch;
}

export function applyPatch(workspace: Workspace, patch: Patch): Workspace {
  const result = { ...workspace, profile: { ...workspace.profile, ...patch.profile } };
  for (const table of tableNames) {
    const changes = patch[table];
    if (!changes) continue;
    result[table] = { ...workspace[table] };
    for (const [id, row] of Object.entries(changes)) {
      if (row === null) delete result[table][id];
      else put(result[table], id, row);
    }
  }
  return result;
}

export function importLocalWorkspace(destination: SchedulerDatabase, local: SchedulerDatabase, prefix: string): SchedulerDatabase {
  const id = (value: string) => `${prefix}:${value}`;
  const alreadyImported = new Set(destination.students.map((student) => student.id));
  const source = new Set(local.students.map((student) => student.id).filter((value) => !alreadyImported.has(id(value))));
  const items = <T extends { id: string; studentId: string }>(entries: T[]) =>
    entries.map((record) => ({ ...record, id: id(record.id), studentId: id(record.studentId) }));
  const mapTests = (tests: TestRecord[]) => items(tests).map((test) => ({
    ...test, studyDayId: test.studyDayId ? id(test.studyDayId) : undefined,
  }));
  return {
    ...destination,
    students: [...destination.students, ...local.students.filter((student) => source.has(student.id)).map((student) => ({
      ...student, id: id(student.id), needsFirstPdfImport: undefined, archivedPlanners: student.archivedPlanners?.map((archive) => ({
        ...archive, id: id(archive.id),
        snapshot: archive.snapshot && {
          studyDays: items(archive.snapshot.studyDays), attendanceRecords: items(archive.snapshot.attendanceRecords), tests: mapTests(archive.snapshot.tests),
        },
      })),
    }))],
    studyDays: [...destination.studyDays, ...items(local.studyDays.filter((entry) => source.has(entry.studentId)))],
    attendanceRecords: [...destination.attendanceRecords, ...items(local.attendanceRecords.filter((entry) => source.has(entry.studentId)))],
    tests: [...destination.tests, ...mapTests(local.tests.filter((entry) => source.has(entry.studentId)))],
    todos: [...(destination.todos ?? []), ...items((local.todos ?? []).filter((entry) => source.has(entry.studentId)))],
    focusSessions: [...(destination.focusSessions ?? []), ...items((local.focusSessions ?? []).filter((entry) => source.has(entry.studentId)))],
  };
}

export async function readWorkspace(client: SupabaseClient): Promise<Workspace> {
  const { data, error } = await client.rpc('scheduler_read');
  if (error) throw error;
  return data;
}

export async function writeWorkspace(client: SupabaseClient, revision: number, patch: Patch): Promise<{ conflict: boolean; workspace: Workspace }> {
  const { data, error } = await client.rpc('scheduler_apply', { p_revision: revision, p_patch: patch });
  if (error) throw error;
  return data;
}

export type Account = { client: SupabaseClient; session: Session };
