import { workspaceSettings } from '@/services/workspaceDefaults';
import { SchedulerDatabase } from '@/types/scheduler';

const STORAGE_KEY = 'scheduler_app_db_v1';

export function loadLocalDatabase(): SchedulerDatabase | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SchedulerDatabase> | null;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) ||
        !Array.isArray(parsed.students) || !parsed.students.length ||
        !parsed.students.every((s) => s && typeof s === 'object' && typeof s.id === 'string' && !['__proto__', 'constructor', 'prototype'].includes(s.id)) ||
        !Array.isArray(parsed.studyDays) || !Array.isArray(parsed.tests)) return null;

    // Migrate legacy studyDays statuses ('present'/'absent' -> 'completed'/'incomplete')
    // and derive attendanceRecords if upgrading from v1 without attendanceRecords
    const migratedStudyDays = parsed.studyDays.map((d) => {
      const rawStatus = d.status as string;
      if (rawStatus === 'present') return { ...d, status: 'completed' as const };
      if (rawStatus === 'absent') return { ...d, status: 'incomplete' as const };
      return d;
    });

    let attendanceRecords = parsed.attendanceRecords;
    if (!Array.isArray(attendanceRecords)) {
      const derivedMap = new Map<string, { id: string; studentId: string; date: string; status: 'present' | 'absent' | 'holiday' }>();
      parsed.studyDays.forEach((d) => {
        const rawStatus = d.status as string;
        if (rawStatus === 'present' || rawStatus === 'absent' || rawStatus === 'holiday') {
          const key = `${d.studentId}::${d.date}`;
          if (!derivedMap.has(key)) {
            derivedMap.set(key, {
              id: `att-${d.studentId}-${d.date}`,
              studentId: d.studentId,
              date: d.date,
              status: rawStatus,
            });
          }
        }
      });
      attendanceRecords = Array.from(derivedMap.values());
    }

    return {
      students: parsed.students,
      userSubjects: parsed.userSubjects,
      activeStudentId: parsed.activeStudentId || parsed.students[0].id,
      studyDays: migratedStudyDays,
      attendanceRecords,
      tests: parsed.tests,
      revisionPlans: Array.isArray(parsed.revisionPlans) ? parsed.revisionPlans : [],
      revisionItems: Array.isArray(parsed.revisionItems) ? parsed.revisionItems : [],
      todos: Array.isArray(parsed.todos) ? parsed.todos : [],
      theme: parsed.theme === 'dark' || parsed.theme === 'light' ? parsed.theme : undefined,
      focusSessions: Array.isArray(parsed.focusSessions) ? parsed.focusSessions : [],
      settings: workspaceSettings(parsed.settings),
    };
  } catch {
    return null;
  }
}

export function saveLocalDatabase(db: SchedulerDatabase | null): boolean {
  try {
    if (db) localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...db, settings: workspaceSettings(db.settings) }));
    else localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    console.warn('Failed to persist Scheduler data to localStorage.');
    return false;
  }
}
