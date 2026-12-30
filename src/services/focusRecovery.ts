import type { FocusLockMode, FocusMode } from '@/types/scheduler';
import type { RevisionLink } from '@/types/revision';
import { maxFocusSeconds, pomodoroPreferences } from './focusTime';
import { validGrace, type GraceSeconds } from './pwaFocusLock';

export type Cycle = ReturnType<typeof pomodoroPreferences> & {
  phase: 'work' | 'short' | 'long';
  workDuration: number;
  completedWork: number;
  waitingForWork?: boolean;
};

export interface Checkpoint {
  subject: string;
  chapter?: string;
  revision?: RevisionLink;
  mode: FocusMode;
  duration: number;
  cycle?: Cycle;
  lock?: FocusLockMode;
  tags: string[];
  distractionCount: number;
  awaySeconds: number;
  grace: GraceSeconds;
  noPause: boolean;
  pausedMs: number;
  startedAt?: number;
  savedAt: number;
  leftAt: number | null;
}

export function checkpointKey(account: string | undefined, profile: string) {
  return 'scheduler-focus-v1:' + (account ?? 'local') + ':' + profile;
}

const integer = (n: number, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(n) && n >= min && n <= max;

export function readCheckpoint(key: string): Checkpoint | undefined {
  try {
    const data: Checkpoint = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (!data || typeof data.subject !== 'string' || !integer(data.duration, 1, maxFocusSeconds)
      || (data.mode !== 'timer' && data.mode !== 'stopwatch')
      || (data.chapter !== undefined && typeof data.chapter !== 'string')
      || (data.revision !== undefined && (typeof data.revision.planId !== 'string' || typeof data.revision.chapterId !== 'string'))
      || (data.lock !== undefined && (data.mode !== 'timer' || !['strict', 'accountability'].includes(data.lock)))
      || !Array.isArray(data.tags) || !data.tags.every(tag => typeof tag === 'string')
      || !validGrace(data.grace) || typeof data.noPause !== 'boolean'
      || !integer(data.distractionCount) || !integer(data.awaySeconds) || !integer(data.pausedMs)
      || !integer(data.savedAt, 1) || (data.startedAt !== undefined && !integer(data.startedAt, 1, data.savedAt))
      || (data.leftAt !== null && !integer(data.leftAt, data.startedAt ?? 1, data.savedAt))) return;
    const c = data.cycle;
    if (c !== undefined && (data.mode !== 'timer' || !['work', 'short', 'long'].includes(c.phase)
      || !integer(c.workDuration, 1, maxFocusSeconds) || !integer(c.completedWork)
      || !integer(c.shortBreakMinutes, 1, 60) || !integer(c.longBreakMinutes, 1, 120)
      || !integer(c.sessionsPerLongBreak, 1, 12)
      || (c.waitingForWork !== undefined && typeof c.waitingForWork !== 'boolean'))) return;
    return data;
  } catch { return; }
}

export function saveCheckpoint(key: string, data?: Checkpoint) {
  try {
    if (data) localStorage.setItem(key, JSON.stringify(data));
    else localStorage.removeItem(key);
    return true;
  } catch { return false; }
}
