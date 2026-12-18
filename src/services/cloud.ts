import type { RevisionItem, RevisionPlan } from '@/types/revision';
import type { Syllabus } from '@/types/syllabus';
import { emptySyllabus, normalizeChapter, syncSyllabusLinks } from '@/services/syllabus';
import { toIsoDate } from '@/utils/dateUtils';
import { createClient } from '@supabase/supabase-js';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { getSubjectCatalog, rewriteSubjectReferences, subjectKey } from '@/services/subjectCategories';
import { getUseCase } from '@/services/workspaceModes';
import { emptyTimetable, overlappingTimeRow, timetableDays, weekdays } from '@/services/timetable';
import { timetableOccurrenceId } from '@/services/timetablePlanner';
import type { TimetableSchedule, WeeklyTimetable } from '@/types/timetable';
import { maxProfilesPerAccount, profileLimitMessage, workspaceSettings } from '@/services/workspaceDefaults';
import type { AppSettings, ArchivedPlannerSummary, AttendanceRecord, FocusSession, SchedulerDatabase, StudentProfile, StudyDayItem, SubjectCategory, TestRecord, TodoItem } from '@/types/scheduler';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
export const authStorageKey = url ? `sb-${new URL(url).hostname.split('.')[0]}-auth-token` : undefined;
export const supabase = url && key ? createClient(url, key, {
  auth: { flowType: 'pkce', storageKey: authStorageKey, skipAutoInitialize: typeof navigator !== 'undefined' && !navigator.onLine },
}) : undefined;

const tableNames = ['student_profiles', 'planners', 'daily_tasks', 'attendance', 'tests', 'todos', 'focus_sessions', 'revision_plans', 'revision_items'] as const;
type Table = typeof tableNames[number];
type Row = Record<string, unknown>;
type Tables = Record<Table, Record<string, Row>>;
export type Workspace = Tables & { revision: number; profile: Row; revisionTrackerSupported?: boolean };
type SubjectCatalogs = NonNullable<SchedulerDatabase['userSubjects']>;
export type Patch = Partial<Record<Table, Record<string, Row | null>>> & {
  profile?: Row;
  revisionBase?: Partial<Record<'revision_plans' | 'revision_items', Record<string, Row>>>;
  subjectBase?: SubjectCatalogs;
  settingsBase?: Row;
  syllabusBase?: Record<string, { syllabus: Syllabus | null; fields: string[] }>;
  timetableBase?: Record<string, { timetable: WeeklyTimetable | null; fields: string[] }>;
};

function emptyTables(): Tables {
  return { student_profiles: {}, planners: {}, daily_tasks: {}, attendance: {}, tests: {}, todos: {}, focus_sessions: {}, revision_plans: {}, revision_items: {} };
}

const unsafeKeys = new Set(['__proto__', 'constructor', 'prototype']);

function put(table: Record<string, unknown>, key: string, row: unknown) {
  if (unsafeKeys.has(key)) return;
  Object.defineProperty(table, key, { value: row, enumerable: true, configurable: true, writable: true });
}

function plannerFlags(modes: StudentProfile['plannerModes'] = ['planner']) {
  return { hasDailyPlanner: modes.includes('planner'), hasTodoList: modes.includes('todos') };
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
  for (const plan of db.revisionPlans ?? []) {
    if (Object.prototype.hasOwnProperty.call(tables.student_profiles, plan.studentId)) put(tables.revision_plans, plan.id, { ...plan });
  }
  for (const item of db.revisionItems ?? []) {
    if (Object.prototype.hasOwnProperty.call(tables.revision_plans, item.planId)) put(tables.revision_items, item.id, { ...item });
  }
  const active = db.students.find((student) => student.id === db.activeStudentId) ?? db.students[0];
  return {
    ...tables,
    revision: 0,
    profile: {
      studentOrder, activeStudentId: db.activeStudentId, studentName: active?.name ?? null,
      grade: active?.grade ?? null, targetExam: active?.targetExam ?? null, school: active?.school ?? null,
      plannerModes: active?.plannerModes ?? ['planner'], ...plannerFlags(active?.plannerModes), theme: db.theme ?? null,
      settings: workspaceSettings(db.settings),
      use_case: getUseCase(active?.useCase), avatar_path: active?.avatar ?? null,
      user_subjects: db.userSubjects ?? {},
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
    revisionPlans: Object.values(workspace.revision_plans) as unknown as RevisionPlan[],
    revisionItems: Object.values(workspace.revision_items) as unknown as RevisionItem[],
    userSubjects: profile.user_subjects as SchedulerDatabase['userSubjects'],
    todos: Object.values(workspace.todos) as unknown as TodoItem[],
    focusSessions: (Object.values(workspace.focus_sessions) as unknown as FocusSession[]).sort((a, b) => a.completedAt.localeCompare(b.completedAt)),
    settings: workspaceSettings(profile.settings as Partial<AppSettings>),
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
  if (profile.settings && typeof profile.settings === 'object' && before.profile.settings && typeof before.profile.settings === 'object') {
    const previous = before.profile.settings as Row;
    patch.settingsBase = Object.fromEntries(Object.keys(profile.settings).map((key) => [key, previous[key]]));
  }
  if (profile.user_subjects !== undefined) {
    const prior = before.profile.user_subjects as SubjectCatalogs | undefined;
    const next = profile.user_subjects as SubjectCatalogs;
    const changed = [...new Set([...Object.keys(prior ?? {}), ...Object.keys(next)])]
      .filter((id) => !same(prior?.[id], next[id]));
    const legacy = changed.some((id) => !prior?.[id]) ? decodeWorkspace(before) : null;
    patch.subjectBase = Object.fromEntries(changed.map((id) => {
      const student = legacy?.students.find((item) => item.id === id);
      const catalog = prior?.[id] ?? (legacy && student ? getSubjectCatalog(legacy, id, getUseCase(student.useCase)) : []);
      return [id, catalog];
    }));
  }
  for (const table of tableNames) {
    const changed = Object.fromEntries([...new Set([...Object.keys(before[table]), ...Object.keys(after[table])])]
      .filter((key) => !same(before[table][key], after[table][key]))
      .map((key) => [key, after[table][key] ?? null]));
    if (!Object.keys(changed).length) continue;
    patch[table] = changed;
    if (table === 'revision_plans' || table === 'revision_items') {
      const original = Object.entries(changed).filter(([id, row]) => row && before[table][id])
        .map(([id]) => [id, before[table][id]]);
      if (original.length) (patch.revisionBase ??= {})[table] = Object.fromEntries(original);
    }
  }
  const timetables = Object.entries(patch.student_profiles ?? {}).flatMap(([id, row]) => {
    const beforeProfile = before.student_profiles[id];
    if (!beforeProfile || !row?.timetable || same(beforeProfile.timetable, row.timetable)) return [];
    const fields = Object.keys({ ...beforeProfile, ...row }).filter((key) => !same(beforeProfile[key], row[key]));
    return [[id, { timetable: (beforeProfile.timetable as WeeklyTimetable | undefined) ?? null, fields }] as const];
  });
  if (timetables.length) patch.timetableBase = Object.fromEntries(timetables);
  const syllabuses = Object.entries(patch.student_profiles ?? {}).flatMap(([id, row]) => {
    const beforeProfile = before.student_profiles[id];
    if (!beforeProfile || !row?.syllabus || same(beforeProfile.syllabus, row.syllabus)) return [];
    const fields = Object.keys({ ...beforeProfile, ...row }).filter((key) => !same(beforeProfile[key], row[key]));
    return [[id, { syllabus: (beforeProfile.syllabus as Syllabus | undefined) ?? null, fields }] as const];
  });
  if (syllabuses.length) patch.syllabusBase = Object.fromEntries(syllabuses);
  return patch;
}

function mergeCatalog(before: SubjectCategory[], local: SubjectCategory[], remote: SubjectCategory[]) {
  const baseline = new Map(before.map((item) => [item.id, item]));
  const localById = new Map(local.map((item) => [item.id, item]));
  const remoteById = new Map(remote.map((item) => [item.id, item]));
  const sharedOrder = (list: SubjectCategory[]) => list.map(({ id }) => id).filter((id) => baseline.has(id) && localById.has(id));
  const order = same(sharedOrder(before), sharedOrder(local)) ? [...remote, ...local] : [...local, ...remote];
  const ids = new Set(order.map(({ id }) => id));
  const merged = [...ids].flatMap((id) => {
    const from = baseline.get(id);
    const here = localById.get(id);
    const there = remoteById.get(id);
    if (!here) return !from && there ? [there] : [];
    if (!there) return from ? [] : [here];
    if (!from) return [here];
    const changes = Object.fromEntries(
      Object.keys({ ...from, ...here }).flatMap((key) => {
        const field = key as keyof SubjectCategory;
        return same(from[field], here[field]) ? [] : [[field, here[field]]];
      }),
    );
    return [{ ...there, ...changes }];
  });
  const names = new Set<string>();
  return merged.filter(({ name }) => {
    const key = subjectKey(name);
    if (names.has(key)) return false;
    names.add(key);
    return true;
  });
}

function mergePresets(
  base: TimetableSchedule['customPresets'], local: TimetableSchedule['customPresets'], remote: TimetableSchedule['customPresets'],
) {
  if (!base && !local) return remote;
  const merged = { ...remote };
  for (const id of Object.keys(base ?? {})) {
    if (!local?.[id]) delete merged[id];
  }
  for (const [id, preset] of Object.entries(local ?? {})) {
    const original = base?.[id];
    if (!original) merged[id] = preset;
    else if (merged[id]) {
      if (preset.label !== original.label) merged[id] = { ...merged[id], label: preset.label };
      if (!same(preset.days, original.days) || !same(preset.rows, original.rows)) {
        merged[id] = { ...merged[id], days: preset.days, rows: preset.rows };
      }
    }
  }
  return merged;
}

function mergeSchedule(base: TimetableSchedule, local: TimetableSchedule, remote: TimetableSchedule): TimetableSchedule {
  const baseRows = new Map(base.rows.map((row) => [row.id, row]));
  const localRows = new Map(local.rows.map((row) => [row.id, row]));
  const remoteRows = new Map(remote.rows.map((row) => [row.id, row]));
  const rows = remote.rows.flatMap((remoteRow) => {
    const baseRow = baseRows.get(remoteRow.id);
    if (!baseRow) return [remoteRow];
    const localRow = localRows.get(remoteRow.id);
    if (!localRow) return [];
    const timeChanged = localRow.start !== baseRow.start || localRow.end !== baseRow.end;
    const time = timeChanged ? localRow : remoteRow;
    const slots = { ...remoteRow.slots };
    for (const day of weekdays) {
      if (same(baseRow.slots[day], localRow.slots[day])) continue;
      const slot = localRow.slots[day];
      if (slot) slots[day] = slot;
      else delete slots[day];
    }
    return [{ id: remoteRow.id, start: time.start, end: time.end, slots }];
  });
  // A concurrent move can occupy the requested time. Keep both rows and their slot edits.
  let restored: boolean;
  do {
    restored = false;
    for (const row of rows) {
      const original = remoteRows.get(row.id)!;
      if (row.start === original.start && row.end === original.end) continue;
      if (!overlappingTimeRow(rows, row, row.id)) continue;
      row.start = original.start;
      row.end = original.end;
      restored = true;
    }
  } while (restored);

  for (const row of local.rows) {
    if (baseRows.has(row.id) || remoteRows.has(row.id)) continue;
    const index = rows.findIndex(({ start, end }) => start === row.start && end === row.end);
    if (index === -1) rows.push(row);
    else rows[index] = { ...rows[index], slots: { ...row.slots, ...rows[index].slots } };
  }
  const week = same(timetableDays(base), timetableDays(local)) ? remote : local;
  const customPresets = mergePresets(base.customPresets, local.customPresets, remote.customPresets);
  const presetId = base.presetId === local.presetId ? remote.presetId : local.presetId;
  return {
    rows,
    days: week.days,
    includeSunday: week.includeSunday,
    presetId: presetId?.startsWith('custom:') && !customPresets?.[presetId] ? undefined : presetId,
    academicSession: base.academicSession === local.academicSession ? remote.academicSession : local.academicSession,
    customPresets,
  };
}

function mergeTimetable(base: WeeklyTimetable, local: WeeklyTimetable, remote: WeeklyTimetable): WeeklyTimetable {
  const workspaceSchedules = { ...remote.workspaceSchedules };
  for (const mode of ['work', 'personal'] as const) {
    const prior = base.workspaceSchedules?.[mode];
    const next = local.workspaceSchedules?.[mode];
    const saved = remote.workspaceSchedules?.[mode];
    if (!next || same(prior, next)) continue;
    workspaceSchedules[mode] = saved ? mergeSchedule(prior ?? emptyTimetable, next, saved) : next;
  }
  return { ...mergeSchedule(base, local, remote), workspaceSchedules };
}


function mergeSyllabus(base: Syllabus, local: Syllabus, remote: Syllabus): Syllabus {
  const mergeItems = <T extends { id: string }>(
    original: T[], current: T[], incoming: T[],
    merge: (before: T, here: T, there: T) => T,
  ): T[] => {
    const baseline = new Map(original.map((item) => [item.id, item]));
    const localById = new Map(current.map((item) => [item.id, item]));
    const remoteIds = new Set(incoming.map(({ id }) => id));
    return [...incoming.flatMap((there) => {
      const before = baseline.get(there.id);
      const here = localById.get(there.id);
      return before ? here ? [merge(before, here, there)] : [] : [there];
    }), ...current.filter(({ id }) => !baseline.has(id) && !remoteIds.has(id))];
  };
  const mergeFields = <T extends object>(before: T, here: T, there: T): T => ({
    ...there,
    ...Object.fromEntries(Object.entries(here).filter(([key, value]) => !same(value, before[key as keyof T]))),
  });
  const presetId = local.presetId === base.presetId ? remote.presetId : local.presetId;
  const chapters = mergeItems(base.chapters, local.chapters, remote.chapters, (before, here, there) => normalizeChapter({
    ...mergeFields(before, here, there),
    topics: mergeItems(before.topics, here.topics, there.topics, mergeFields),
  }));
  const baselineChapterIds = new Set(base.chapters.map(({ id }) => id));
  return {
    presetId,
    revisionThreshold: local.revisionThreshold === base.revisionThreshold ? remote.revisionThreshold : local.revisionThreshold,
    chapters: local.presetId === remote.presetId ? chapters : chapters.filter((chapter) =>
      !chapter.presetId || chapter.presetId === presetId || baselineChapterIds.has(chapter.id)),
  };
}

export function applyPatch(workspace: Workspace, patch: Patch, baseline?: Workspace): Workspace {
  const result = { ...workspace, profile: { ...workspace.profile, ...patch.profile } };
  if (patch.settingsBase && patch.profile?.settings && typeof patch.profile.settings === 'object') {
    const changed = Object.entries(patch.profile.settings).filter(([key, value]) => !same(patch.settingsBase?.[key], value));
    result.profile.settings = { ...workspace.profile.settings as Row | undefined, ...Object.fromEntries(changed) };
  }

  for (const table of tableNames) {
    const changes = patch[table];
    if (!changes) continue;
    result[table] = { ...workspace[table] };
    for (const [id, row] of Object.entries(changes)) {
      if (row === null) {
        delete result[table][id];
        continue;
      }
      const before = baseline?.[table][id] ??
        ((table === 'revision_plans' || table === 'revision_items') ? patch.revisionBase?.[table]?.[id] : undefined);
      const remote = workspace[table][id];
      const timetableBase = table === 'student_profiles' ? patch.timetableBase?.[id] : undefined;
      const syllabusBase = table === 'student_profiles' ? patch.syllabusBase?.[id] : undefined;
      if ((before || timetableBase || syllabusBase) && !remote) continue;
      const fields = before
        ? Object.keys({ ...before, ...row }).filter((key) => !same(before[key], row[key]))
        : syllabusBase?.fields ?? timetableBase?.fields;
      const merged = remote && fields ? { ...remote, ...Object.fromEntries(fields.map((key) => [key, row[key]])) } : row;
      if (timetableBase && row.timetable && remote?.timetable) {
        merged.timetable = mergeTimetable(timetableBase.timetable ?? emptyTimetable, row.timetable as WeeklyTimetable, remote.timetable as WeeklyTimetable);
      }
      if (syllabusBase && remote && row.syllabus) {
        merged.syllabus = mergeSyllabus(syllabusBase.syllabus ?? emptySyllabus,
          row.syllabus as Syllabus, (remote.syllabus as Syllabus | undefined) ?? emptySyllabus);
      }
      put(result[table], id, merged);
    }
  }

  if (patch.student_profiles || patch.revision_plans || patch.revision_items) {
    result.revision_plans = Object.fromEntries(Object.entries(result.revision_plans)
      .filter(([, row]) => typeof row.studentId === 'string' && Object.prototype.hasOwnProperty.call(result.student_profiles, row.studentId)));
    result.revision_items = Object.fromEntries(Object.entries(result.revision_items)
      .filter(([, row]) => typeof row.planId === 'string' && Object.prototype.hasOwnProperty.call(result.revision_plans, row.planId)
        && (typeof row.parentId !== 'string' || result.revision_items[row.parentId]?.planId === row.planId)));
  }

  const renames: { studentId: string; names: string[]; to: string }[] = [];
  if (patch.subjectBase && patch.profile?.user_subjects !== undefined) {
    const remote = workspace.profile.user_subjects as SubjectCatalogs | undefined;
    const local = patch.profile.user_subjects as SubjectCatalogs;
    const catalogs = { ...remote };
    for (const [studentId, before] of Object.entries(patch.subjectBase)) {
      if (unsafeKeys.has(studentId)) continue;
      const here = local[studentId];
      const there = remote?.[studentId];
      if (!here) { delete catalogs[studentId]; continue; }
      put(catalogs, studentId, there ? mergeCatalog(before, here, there) : here);
      for (const item of catalogs[studentId]) {
        const prior = before.find(({ id }) => id === item.id);
        const remoteItem = there?.find(({ id }) => id === item.id);
        if (prior && prior.name !== item.name) {
          renames.push({
            studentId,
            names: [...new Set([prior.name, ...(remoteItem ? [remoteItem.name] : [])])]
              .filter((old) => !catalogs[studentId].some((category) => category.name === old)),
            to: item.name,
          });
        }
      }
    }
    result.profile.user_subjects = catalogs;
  }

  const reconcileLinks = Boolean(patch.syllabusBase || patch.daily_tasks || patch.todos);
  if (!renames.length && !reconcileLinks) return result;
  let decoded = decodeWorkspace(result);
  if (!decoded) return result;
  for (const { studentId, names, to } of renames) {
    for (const old of names) decoded = rewriteSubjectReferences(decoded, studentId, old, to);
  }
  if (reconcileLinks) {
    const today = toIsoDate(new Date());
    for (const student of decoded.students) {
      if (getUseCase(student.useCase) === 'study' && student.syllabus) {
        decoded = syncSyllabusLinks(decoded, student.id, student.syllabus.chapters, today);
      }
    }
  }
  const encoded = encodeWorkspace(decoded);
  const studentProfiles = { ...result.student_profiles };
  for (const { studentId } of renames) {
    if (!studentProfiles[studentId]?.syllabus) continue;
    put(studentProfiles, studentId, { ...studentProfiles[studentId], syllabus: encoded.student_profiles[studentId]?.syllabus });
  }
  return { ...result, student_profiles: studentProfiles, daily_tasks: encoded.daily_tasks, planners: encoded.planners, tests: encoded.tests,
    todos: encoded.todos, focus_sessions: encoded.focus_sessions };
}

export function profilesToImport(destination: SchedulerDatabase, local: SchedulerDatabase, prefix: string) {
  const alreadyImported = new Set(destination.students.map((student) => student.id));
  const profiles = local.students.filter(({ id }) => !alreadyImported.has(`${prefix}:${id}`));
  if (profiles.length > 0 && destination.students.length + profiles.length > maxProfilesPerAccount) {
    throw new Error(profileLimitMessage + ' This import needs space for ' + profiles.length + (profiles.length === 1 ? ' profile.' : ' profiles.'));
  }
  return profiles;
}

export function importLocalWorkspace(destination: SchedulerDatabase, local: SchedulerDatabase, prefix: string): SchedulerDatabase {
  const id = (value: string) => `${prefix}:${value}`;
  const profiles = profilesToImport(destination, local, prefix);
  const source = new Set(profiles.map((student) => student.id));
  const items = <T extends { id: string; studentId: string }>(entries: T[]) =>
    entries.map((record) => ({ ...record, id: id(record.id), studentId: id(record.studentId) }));
  const revisionLink = <T extends { planId: string; chapterId: string }>(link?: T) =>
    link && { ...link, planId: id(link.planId), chapterId: id(link.chapterId) };
  const plans = (local.revisionPlans ?? []).filter((plan) => source.has(plan.studentId));
  const planIds = new Set(plans.map((plan) => plan.id));
  const mapPlanner = (days: StudyDayItem[], attendance: AttendanceRecord[], tests: TestRecord[]) => {
    const dayIds = new Map(days.map((day) => [
      day.id, day.timetable ? timetableOccurrenceId(id(day.studentId), day.timetable) : id(day.id),
    ]));
    return {
      studyDays: days.map((day) => ({ ...day, id: dayIds.get(day.id) ?? id(day.id), studentId: id(day.studentId), revisionTarget: revisionLink(day.revisionTarget) })),
      attendanceRecords: items(attendance),
      tests: items(tests).map((test) => ({
        ...test, revisionPlanId: test.revisionPlanId ? id(test.revisionPlanId) : undefined, studyDayId: test.studyDayId ? dayIds.get(test.studyDayId) ?? id(test.studyDayId) : undefined,
      })),
    };
  };
  const active = mapPlanner(
    local.studyDays.filter((entry) => source.has(entry.studentId)),
    local.attendanceRecords.filter((entry) => source.has(entry.studentId)),
    local.tests.filter((entry) => source.has(entry.studentId)),
  );
  return {
    ...destination,
    userSubjects: { ...destination.userSubjects, ...Object.fromEntries([...source].flatMap((studentId) => {
      const catalog = local.userSubjects?.[studentId];
      return catalog ? [[id(studentId), catalog]] : [];
    })) },
    students: [...destination.students, ...profiles.map((student) => ({
      ...student, id: id(student.id), archivedPlanners: student.archivedPlanners?.map((archive) => ({
        ...archive, id: id(archive.id),
        snapshot: archive.snapshot && mapPlanner(archive.snapshot.studyDays, archive.snapshot.attendanceRecords, archive.snapshot.tests),
      })),
    }))],
    studyDays: [...destination.studyDays, ...active.studyDays],
    attendanceRecords: [...destination.attendanceRecords, ...active.attendanceRecords],
    tests: [...destination.tests, ...active.tests],
    todos: [...(destination.todos ?? []), ...items((local.todos ?? []).filter((entry) => source.has(entry.studentId)))
      .map((todo) => ({ ...todo, seriesId: todo.seriesId ? id(todo.seriesId) : undefined, revisionTarget: revisionLink(todo.revisionTarget) }))],
    focusSessions: [...(destination.focusSessions ?? []), ...items((local.focusSessions ?? []).filter((entry) => source.has(entry.studentId)))
      .map((session) => ({ ...session, revisionLink: revisionLink(session.revisionLink) }))],
    revisionPlans: [...(destination.revisionPlans ?? []), ...items(plans)],
    revisionItems: [...(destination.revisionItems ?? []), ...(local.revisionItems ?? []).filter((item) => planIds.has(item.planId))
      .map((item) => ({ ...item, id: id(item.id), planId: id(item.planId), parentId: item.parentId ? id(item.parentId) : undefined }))],
  };
}

function withRevisionTables(workspace: Omit<Workspace, 'revision_plans' | 'revision_items'> & Partial<Pick<Workspace, 'revision_plans' | 'revision_items'>>): Workspace {
  return {
    ...workspace,
    revision_plans: workspace.revision_plans ?? {},
    revision_items: workspace.revision_items ?? {},
    revisionTrackerSupported: !!workspace.revision_plans && !!workspace.revision_items,
  };
}

export async function readWorkspace(client: SupabaseClient, signal?: AbortSignal): Promise<Workspace> {
  const request = client.rpc('scheduler_read');
  const { data, error, status } = await (signal ? request.abortSignal(signal) : request);
  if (error) throw Object.assign(new Error(error.message), { status });
  return withRevisionTables(data);
}

export async function writeWorkspace(client: SupabaseClient, revision: number, patch: Patch): Promise<{ conflict: boolean; workspace: Workspace }> {
  const { subjectBase: _subjectBase, settingsBase: _settingsBase, timetableBase: _timetableBase, syllabusBase: _syllabusBase, revisionBase: _revisionBase, ...changes } = patch;
  const { data, error } = await client.rpc('scheduler_apply', { p_revision: revision, p_patch: changes });
  if (error) throw error;
  if ((patch.revision_plans || patch.revision_items) && (!data.workspace.revision_plans || !data.workspace.revision_items)) {
    throw new Error('Revision changes are saved on this device. Cloud sync needs the Revision Tracker migration.');
  }
  return { ...data, workspace: withRevisionTables(data.workspace) };
}

export type Account = { client: SupabaseClient; session: Session };
