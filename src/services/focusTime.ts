import type { AppSettings, FocusSession } from '@/types/scheduler';

export const maxFocusSeconds = 100 * 60 * 60 - 1;
export const defaultFocusRingtoneSeconds = 6;
export const maxFocusRingtoneSeconds = 30;

export function focusRingtoneDuration(settings: AppSettings) {
  const seconds = settings.focusRingtoneSeconds;
  return typeof seconds === 'number' && Number.isInteger(seconds) && seconds >= 1 && seconds <= maxFocusRingtoneSeconds
    ? seconds
    : defaultFocusRingtoneSeconds;
}

export function focusDuration(settings: AppSettings) {
  const seconds = Math.round(settings.pomodoroSeconds ?? settings.pomodoroMinutes * 60);
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, maxFocusSeconds) : 25 * 60;
}

export function sessionSeconds(session: FocusSession) {
  return session.durationSeconds ?? Math.round(session.durationMinutes * 60);
}

/**
 * Returns credited focus seconds for totals and KPIs (interrupted sessions earn no credit).
 */
export function creditedSessionSeconds(session: FocusSession) {
  return session.interrupted ? 0 : sessionSeconds(session);
}

export function splitDuration(seconds: number) {
  return { hours: Math.floor(seconds / 3600), minutes: Math.floor(seconds / 60) % 60, seconds: seconds % 60 };
}

export function formatDuration(total: number) {
  return Object.values(splitDuration(total)).map((part) => String(part).padStart(2, '0')).join(':');
}

export function formatElapsed(total: number) {
  const { hours, minutes, seconds } = splitDuration(total);
  return [hours && `${hours} hr`, minutes && `${minutes} min`, seconds && `${seconds} sec`].filter(Boolean).join(' ') || '0 min';
}

export function pomodoroPreferences(settings: AppSettings) {
  const integer = (value: number | undefined, fallback: number, maximum: number) =>
    typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= maximum ? value : fallback;
  return {
    shortBreakMinutes: integer(settings.shortBreakMinutes, 5, 60),
    longBreakMinutes: integer(settings.longBreakMinutes, 15, 120),
    sessionsPerLongBreak: integer(settings.sessionsPerLongBreak, 4, 12),
  };
}
