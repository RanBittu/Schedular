import { defaultPreference } from '@/services/ai';
import { canImportPdf } from '@/services/workspaceModes';
import type { AppSettings, SchedulerDatabase, StudentProfile } from '@/types/scheduler';

export const defaultSettings: AppSettings = {
  geminiApiKey: '',
  supabaseUrl: '',
  supabaseAnonKey: '',
  pomodoroMinutes: 25,
  deepWorkMinutes: 50,
  ai: defaultPreference,
};

export function newWorkspace(
  profile: Pick<StudentProfile, 'id' | 'email' | 'name' | 'grade' | 'plannerModes' | 'useCase' | 'avatar'>,
  theme: SchedulerDatabase['theme'],
): SchedulerDatabase {
  const student: StudentProfile = {
    ...profile,
    initials: profile.name.split(/\s+/).slice(0, 2).map((word) => word[0].toUpperCase()).join(''),
    avatarBg: '#CCD5AE',
    targetAttendance: 85,
    targetScore: 85,
    needsFirstPdfImport: canImportPdf(profile) && (profile.plannerModes?.includes('planner') ?? true),
  };
  return {
    students: [student], activeStudentId: student.id, studyDays: [], attendanceRecords: [],
    tests: [], todos: [], focusSessions: [], settings: defaultSettings, theme,
  };
}
