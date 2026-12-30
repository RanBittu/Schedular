import type { AppSettings, SchedulerDatabase, StudentProfile, SyllabusPresetPreferences } from '@/types/scheduler';
import { applyProfileSyllabusPreset } from '@/services/syllabusPresetImport';
import { toIsoDate } from '@/utils/dateUtils';

export const maxProfilesPerAccount = 5;
export const profileLimitMessage = `You can have up to ${maxProfilesPerAccount} profiles per account.`;

export const defaultSettings: AppSettings = {
  pomodoroMinutes: 25,
  deepWorkMinutes: 50,
};

export function workspaceSettings(settings?: Partial<AppSettings> | null): AppSettings {
  return {
    pomodoroMinutes: settings?.pomodoroMinutes ?? defaultSettings.pomodoroMinutes,
    ...(settings?.pomodoroSeconds === undefined ? {} : { pomodoroSeconds: settings.pomodoroSeconds }),
    ...(settings?.focusRingtoneSeconds === undefined ? {} : { focusRingtoneSeconds: settings.focusRingtoneSeconds }),
    ...(settings?.focusMuted === undefined ? {} : { focusMuted: settings.focusMuted }),
    ...(settings?.focusGraceSeconds === undefined ? {} : { focusGraceSeconds: settings.focusGraceSeconds }),
    ...(settings?.focusNoPause === undefined ? {} : { focusNoPause: settings.focusNoPause }),
    deepWorkMinutes: settings?.deepWorkMinutes ?? defaultSettings.deepWorkMinutes,
    ...(settings?.todoRollover === undefined ? {} : { todoRollover: settings.todoRollover }),
    ...(settings?.pomodoroCycle === undefined ? {} : { pomodoroCycle: settings.pomodoroCycle }),
    ...(settings?.shortBreakMinutes === undefined ? {} : { shortBreakMinutes: settings.shortBreakMinutes }),
    ...(settings?.longBreakMinutes === undefined ? {} : { longBreakMinutes: settings.longBreakMinutes }),
    ...(settings?.sessionsPerLongBreak === undefined ? {} : { sessionsPerLongBreak: settings.sessionsPerLongBreak }),
    ...(settings?.browserNotifications === undefined ? {} : { browserNotifications: settings.browserNotifications }),
    ...(settings?.focusLockDefaultEnabled === undefined ? {} : { focusLockDefaultEnabled: settings.focusLockDefaultEnabled }),
    ...(settings?.focusLockDefaultMode === undefined ? {} : { focusLockDefaultMode: settings.focusLockDefaultMode }),
  };
}

export function newWorkspace(
  profile: Pick<StudentProfile, 'id' | 'email' | 'name' | 'grade' | 'targetExam' | 'plannerModes' | 'useCase' | 'avatar'> & SyllabusPresetPreferences,
  theme: SchedulerDatabase['theme'],
  { seedSyllabus = true } = {},
): SchedulerDatabase {
  const student: StudentProfile = {
    ...profile,
    initials: profile.name.split(/\s+/).slice(0, 2).map((word) => word[0].toUpperCase()).join(''),
    avatarBg: '#CCD5AE',
    targetAttendance: 85,
    targetScore: 85,
  };
  const db: SchedulerDatabase = {
    students: [student], activeStudentId: student.id, studyDays: [], attendanceRecords: [],
    tests: [], todos: [], focusSessions: [], settings: defaultSettings, theme,
  };
  return seedSyllabus ? applyProfileSyllabusPreset(db, student.id, toIsoDate(new Date()), 'add') : db;
}
