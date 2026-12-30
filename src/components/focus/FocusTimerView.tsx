import { notifyWorkspace } from '@/services/workspaceNotifications';
import { useFocusWakeLock } from './useFocusWakeLock';
import { FocusSessionFollowUp } from './FocusSessionFollowUp';
import { FocusLockSetup } from './FocusLockSetup';
import { FocusLockOverlay } from './FocusLockOverlay';
import { chapterTitle } from '@/services/syllabus';
import { openSearchSection, useSearchRequest } from '@/components/layout/searchNavigation';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { AlertTriangle, BookOpen, ChevronRight, Pause, Play, RotateCcw, SlidersHorizontal, TimerReset } from 'lucide-react';
import { useAccount } from '@/store/AccountContext';
import { useScheduler } from '@/store/SchedulerContext';
import { Button, Card, Modal, Select } from '@/components/ui/Primitives';

import { creditedSessionSeconds, focusDuration, focusRingtoneDuration, formatDuration, formatElapsed, pomodoroPreferences } from '@/services/focusTime';
import { checkpointKey, readCheckpoint, saveCheckpoint, type Cycle } from '@/services/focusRecovery';
import { pulse, validGrace, buildFocusLockNudge, STRICT_GRACE_SECONDS, useIsMobilePwa } from '@/services/pwaFocusLock';
import { revisionTree } from '@/services/revision';
import type { RevisionLink } from '@/types/revision';
import type { FocusLockMode, FocusMode } from '@/types/scheduler';
import { DurationFields } from './DurationFields';
import { FocusLog } from './FocusLog';

function playCompletionRingtone(audio: AudioContext, seconds: number) {
  const start = audio.currentTime;
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  tone.type = 'triangle';
  for (let pulse = 0; pulse < seconds * 2; pulse += 1) {
    const at = start + pulse * 0.5;
    tone.frequency.setValueAtTime(pulse % 2 === 0 ? 880 : 1174.66, at);
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(0.65, at + 0.02);
    volume.gain.setValueAtTime(0.65, at + 0.35);
    volume.gain.linearRampToValueAtTime(0, at + 0.44);
  }
  tone.connect(volume).connect(audio.destination);
  tone.onended = () => { tone.disconnect(); volume.disconnect(); };
  tone.start(start);
  tone.stop(start + seconds);
}

function completedWorkLabel(cycle: Cycle) {
  return (cycle.completedWork + 1) % cycle.sessionsPerLongBreak === 0
    ? 'Your long break has started.' : 'Your short break has started.';
}

function pushFocusLockGuard() {
  const history = window.history;
  if (history.state?.focusLockGuard) return;
  try {
    history.pushState({ ...history.state, focusLockGuard: true }, '');
  } catch {
    // The lock screen still works if the browser restricts history changes.
  }
}

interface TimerProps {
  visible: boolean;
  onFocusLockChange: (locked: boolean) => void;
  pageTitle: string;
}

// Only one tab should restore and credit a profile's running session.
export function FocusTimerView(props: TimerProps) {
  const { activeStudent } = useScheduler();
  const account = useAccount();
  const storageKey = checkpointKey(account?.session.user.id, activeStudent.id);
  // Keep drafts and completion audio mounted while another page is open.
  const [instance, setInstance] = useState(0);
  const [busy, setBusy] = useState(false);
  const [ownsTimer, setOwnsTimer] = useState(false);
  const [pendingRecovery, setPendingRecovery] = useState(() => !!readCheckpoint(storageKey));
  const needed = props.visible || busy || pendingRecovery;
  const onBusy = useCallback((active: boolean) => {
    setBusy(active);
    setPendingRecovery(false);
  }, []);
  useEffect(() => {
    if (!needed) return;
    const acquire = () => {
      if (readCheckpoint(storageKey)) setInstance(previous => previous + 1);
      else setInstance(previous => previous || 1);
      setOwnsTimer(true);
    };
    if (!navigator.locks) {
      acquire();
      return () => setOwnsTimer(false);
    }
    const controller = new AbortController();
    const { signal } = controller;
    void navigator.locks.request(storageKey, { signal }, () => new Promise<void>(release => {
      if (signal.aborted) return release();
      signal.addEventListener('abort', () => release(), { once: true });
      acquire();
    })).catch(() => { if (!signal.aborted) acquire(); });
    return () => { controller.abort(); setOwnsTimer(false); };
  }, [needed, storageKey]);
  return <>
    {!ownsTimer && props.visible && <p role="status">Waiting for Timer. If it’s open in another tab, close that tab to continue here.</p>}
    {instance > 0 && <Timer key={instance} {...props} visible={ownsTimer && props.visible} storageKey={storageKey} onBusy={onBusy} />}
  </>;
}

function Timer({ visible, onFocusLockChange, storageKey, onBusy, pageTitle }: TimerProps & {
  storageKey: string; onBusy: (busy: boolean) => void;
}) {
  const [saved] = useState(() => readCheckpoint(storageKey));
  const recoverLock = !!saved?.lock && (!saved.cycle || (saved.cycle.phase === 'work' && !saved.cycle.waitingForWork));
  const [recovered, setRecovered] = useState(!!saved && !recoverLock);
  const [storageError, setStorageError] = useState(false);
  const [leftAt, setLeftAt] = useState<number | null>(recoverLock && saved?.startedAt ? saved.leftAt ?? saved.savedAt : null);
  const [policy, setPolicy] = useState(saved && { grace: saved.grace, noPause: saved.noPause });
  const { setActiveView, studentStudyDays, today, studentFocusSessions, db, subjectOptions, workspaceLabels, updateSettings, recordFocusSession, syllabus, revisionPlans, revisionItems, focusRequest, clearFocusRequest } = useScheduler();
  const isMobilePwa = useIsMobilePwa();
  const grace = policy?.grace ?? (validGrace(db.settings.focusGraceSeconds) ? db.settings.focusGraceSeconds : STRICT_GRACE_SECONDS);
  const noPause = policy?.noPause ?? !!db.settings.focusNoPause;
  const defaultSeconds = focusDuration(db.settings);
  const ringtoneSeconds = focusRingtoneDuration(db.settings);
  const defaultLockEnabled = Boolean(db.settings.focusLockDefaultEnabled);
  const defaultLockMode: FocusLockMode = db.settings.focusLockDefaultMode === 'strict' ? 'strict' : 'accountability';
  const todaySubject = studentStudyDays.find((item) => item.date === today && subjectOptions.includes(item.subject))?.subject;
  const suggestedSubject = todaySubject ?? subjectOptions[0] ?? '';
  const [inputSeconds, setInputSeconds] = useState(defaultSeconds);
  const [duration, setDuration] = useState(saved?.duration ?? defaultSeconds);
  const [cycle, setCycle] = useState<Cycle | undefined>(saved?.cycle);
  const onBreak = Boolean(cycle && cycle.phase !== 'work');
  const [followUps, setFollowUps] = useState<string[]>([]);
  const followUp = followUps.length ? studentFocusSessions.find(({ id }) => id === followUps[0]) : undefined;
  useEffect(() => {
    if (followUps.length && !followUp) setFollowUps((items) => items.slice(1));
  }, [followUp, followUps.length]);
  const [mode, setMode] = useState<FocusMode>(saved?.mode ?? 'timer');
  const [lockEnabled, setLockEnabled] = useState(saved ? !!saved.lock : defaultLockEnabled);
  const [lockMode, setLockMode] = useState<FocusLockMode>(saved?.lock ?? defaultLockMode);
  const [avoidedDistractions, setAvoidedDistractions] = useState<string[]>(saved?.tags ?? []);
  const [sessionLockMode, setSessionLockMode] = useState<FocusLockMode | undefined>(saved?.lock);
  const [sessionDistractions, setSessionDistractions] = useState<string[]>(saved?.tags ?? []);
  const [distractionCount, setDistractionCount] = useState(saved?.distractionCount ?? 0);
  const [awaySeconds, setAwaySeconds] = useState(saved?.awaySeconds ?? 0);
  const [lockWarning, setLockWarning] = useState<string>();
  const [giveUpOpen, setGiveUpOpen] = useState(false);
  const [interruptedSummary, setInterruptedSummary] = useState<{ title: string; detail: string }>();
  const [startedAt, setStartedAt] = useState<number | undefined>(recoverLock ? saved?.startedAt : undefined);
  const [pausedMs, setPausedMs] = useState(saved ? saved.pausedMs +
    (!recoverLock && saved.startedAt ? saved.savedAt - saved.startedAt : 0) : 0);
  const [clock, setClock] = useState(Date.now);
  const [logOpen, setLogOpen] = useState(false);
  const [logSession, setLogSession] = useState<string>();
  const openLog = (id?: string) => { setLogSession(id); setLogOpen(true); };
  useSearchRequest('focus', (request) => {
    if (!visible) return false;
    if (request.kind === 'section') openSearchSection(request.id);
    if (request.kind === 'log') openLog(request.id);
  });
  const [resetPending, setResetPending] = useState(false);
  const [showZero, setShowZero] = useState(false);
  const [sessions, setSessions] = useState(0);
  const [selected, setSelected] = useState(saved?.subject ?? suggestedSubject);
  const [chapterId, setChapterId] = useState(saved?.chapter ?? '');
  const [revisionPlanId, setRevisionPlanId] = useState(saved?.revision?.planId ?? '');
  const [revisionChapterId, setRevisionChapterId] = useState(saved?.revision?.chapterId ?? '');
  const plans = revisionPlans.filter((plan) => !plan.archived);
  const activePlan = plans.find(({ id }) => id === revisionPlanId);
  const planChapters = activePlan ? revisionTree(revisionItems.filter(({ planId }) => planId === activePlan.id))
    .flatMap(({ chapters }) => chapters.filter(({ chapter, topics }) => chapter.selected || topics.some(({ selected }) => selected))
      .map(({ chapter }) => chapter)) : [];
  const revisionChapter = planChapters.find(({ id }) => id === revisionChapterId);
  const selectedChapter = syllabus.chapters.find(({ id }) => id === chapterId);
  const focusSubject = revisionChapter?.subject ?? selectedChapter?.subject ?? (subjectOptions.includes(selected) ? selected : suggestedSubject);

  const [sessionChapter, setSessionChapter] = useState<string | undefined>(saved?.chapter);
  const [sessionRevision, setSessionRevision] = useState<RevisionLink | undefined>(saved?.revision);
  const running = startedAt !== undefined;
  useFocusWakeLock(running);
  const [sessionSubject, setSessionSubject] = useState<string | undefined>(saved?.subject);
  const focusSubjects = [...new Set([...subjectOptions, focusSubject, sessionSubject ?? ''].filter(Boolean))];
  useLayoutEffect(() => {
    if (!focusRequest || !visible || sessionSubject !== undefined) return;
    const chapter = syllabus.chapters.find(({ id }) => id === focusRequest.chapterId);
    if (chapter) {
      setChapterId(chapter.id);
      setSelected(chapter.subject);
      setRevisionPlanId('');
      setRevisionChapterId('');
    }
    clearFocusRequest();
  }, [focusRequest, clearFocusRequest, visible, sessionSubject, syllabus.chapters]);

  const elapsedMs = pausedMs + (startedAt === undefined ? 0 : Math.max(0, clock - startedAt));
  const countingDown = mode === 'timer';
  const elapsed = Math.min(Math.floor(elapsedMs / 1000), countingDown ? duration : Infinity);
  // Fullscreen can temporarily replace the standalone display mode. Eligibility is captured at Start.
  const lockSessionActive = Boolean(sessionLockMode && !onBreak && !cycle?.waitingForWork);
  const audioRef = useRef<AudioContext>();
  const completedStart = useRef<number>();
  const leftAtRef = useRef<number | null>(leftAt);
  const lockStats = useRef({ distractionCount, awaySeconds });
  const restored = useRef(false);
  useLayoutEffect(() => {
    if (!saved || restored.current) return;
    restored.current = true;
    setActiveView('focus');
    if (recoverLock) pushFocusLockGuard();
  }, [saved, recoverLock, setActiveView]);

  const persist = useCallback(() => {
    if (sessionSubject === undefined) return;
    const ok = saveCheckpoint(storageKey, {
      subject: sessionSubject, chapter: sessionChapter, revision: sessionRevision, mode, duration, cycle,
      lock: sessionLockMode, tags: sessionDistractions, ...lockStats.current, grace, noPause,
      pausedMs, startedAt, savedAt: Date.now(), leftAt: leftAtRef.current,
    });
    setStorageError(!ok);
  }, [storageKey, sessionSubject, sessionChapter, sessionRevision, mode, duration, cycle, sessionLockMode,
    sessionDistractions, grace, noPause, pausedMs, startedAt]);

  useLayoutEffect(() => {
    onBusy(sessionSubject !== undefined || !!interruptedSummary || !!followUps.length);
    if (sessionSubject === undefined) {
      if (saved && restored.current) saveCheckpoint(storageKey);
      return;
    }
    persist();
    if (!running) return;
    // Keep a heartbeat for abrupt termination, but never move the departure timestamp forward.
    const heartbeat = window.setInterval(() => {
      if (!document.hidden && leftAtRef.current === null) persist();
    }, 1000);
    window.addEventListener('pagehide', persist);
    return () => { window.clearInterval(heartbeat); window.removeEventListener('pagehide', persist); };
  }, [persist, running, saved, storageKey, sessionSubject, onBusy, interruptedSummary, followUps.length]);

  const fullscreenRequest = useRef<Promise<void>>();

  useLayoutEffect(() => {
    onFocusLockChange(lockSessionActive);
    return () => onFocusLockChange(false);
  }, [lockSessionActive, onFocusLockChange]);

  const exitLockFullscreen = useCallback(() => {
    const request = fullscreenRequest.current;
    fullscreenRequest.current = undefined;
    void request?.then(() => {
      if (!fullscreenRequest.current && document.fullscreenElement === document.documentElement) {
        return document.exitFullscreen?.();
      }
    }).catch(() => {});
  }, []);

  useEffect(() => () => exitLockFullscreen(), [exitLockFullscreen]);

  useEffect(() => {
    if (sessionSubject !== undefined) return;
    setLockEnabled(defaultLockEnabled);
    setLockMode(defaultLockMode);
  }, [defaultLockEnabled, defaultLockMode, sessionSubject]);

  useEffect(() => () => {
    const audio = audioRef.current;
    audioRef.current = undefined;
    if (audio && audio.state !== 'closed') void audio.close().catch(() => {});
  }, []);

  const prepareAudio = () => {
    try {
      const audio = audioRef.current ??= new AudioContext();
      if (audio.state !== 'running') void audio.resume().catch(() => {});
    } catch {
      // Audio may be unavailable, but the timer can still run and log sessions.
    }
  };

  useEffect(() => {
    if (sessionSubject !== undefined) return;
    setInputSeconds(defaultSeconds);
    setDuration(defaultSeconds);
  }, [defaultSeconds, sessionSubject]);

  useEffect(() => {
    if (startedAt === undefined) return;
    const tick = () => setClock(Date.now());
    const interval = window.setInterval(tick, 150);
    document.addEventListener('visibilitychange', tick);
    return () => { window.clearInterval(interval); document.removeEventListener('visibilitychange', tick); };
  }, [startedAt]);

  const clearLockSessionState = useCallback(() => {
    setStorageError(false);
    saveCheckpoint(storageKey);
    setPolicy(undefined);
    setRecovered(false);
    setLeftAt(null);
    leftAtRef.current = null;
    setCycle(undefined);
    setStartedAt(undefined);
    setPausedMs(0);
    setSessionSubject(undefined);
    setSessionChapter(undefined);
    setSessionRevision(undefined);
    setSessionLockMode(undefined);
    setSessionDistractions([]);
    lockStats.current = { distractionCount: 0, awaySeconds: 0 };
    setDistractionCount(0);
    setAwaySeconds(0);
    setLockWarning(undefined);
    setGiveUpOpen(false);
    setShowZero(false);
    exitLockFullscreen();
  }, [exitLockFullscreen, storageKey]);

  const logSessionTime = (seconds: number, lockMetadata?: {
    focusLockMode?: FocusLockMode;
    avoidedDistractions?: string[];
    distractionCount?: number;
    awaySeconds?: number;
    interrupted?: boolean;
    note?: string;
  }) => {
    const id = recordFocusSession(sessionSubject ?? '', seconds, mode, sessionChapter, sessionRevision, lockMetadata);
    if (!id) return;
    if (!lockMetadata?.interrupted) {
      setSessions(count => count + 1);
      if (sessionChapter || sessionRevision) setFollowUps((items) => [...items, id]);
    }
  };

  const finishTimer = (skipBreak = false) => {
    if (!skipBreak && (startedAt === undefined || completedStart.current === startedAt)) return;
    completedStart.current = startedAt;
    setRecovered(false);
    setPausedMs(0);
    setShowZero(false);
    const activeLock = sessionLockMode;
    const lockedStats = activeLock ? {
      focusLockMode: activeLock,
      avoidedDistractions: sessionDistractions,
      ...lockStats.current,
    } : undefined;
    if (!onBreak) logSessionTime(duration, lockedStats);

    if (cycle) {
      const completedWork = cycle.completedWork + (onBreak ? 0 : 1);
      const phase = onBreak ? 'work' : completedWork % cycle.sessionsPerLongBreak === 0 ? 'long' : 'short';
      const waitingForWork = phase === 'work' && !!activeLock;
      setCycle({ ...cycle, completedWork, phase, waitingForWork });
      setDuration(phase === 'work' ? cycle.workDuration : (phase === 'short' ? cycle.shortBreakMinutes : cycle.longBreakMinutes) * 60);
      lockStats.current = { distractionCount: 0, awaySeconds: 0 };
      setDistractionCount(0);
      setAwaySeconds(0);
      setLockWarning(undefined);
      setGiveUpOpen(false);
      if (phase !== 'work') exitLockFullscreen();
      const now = Date.now();
      setClock(now);
      setStartedAt(waitingForWork ? undefined : now);
    } else {
      clearLockSessionState();
    }

    if (skipBreak) return;
    if (!db.settings.focusMuted && audioRef.current?.state === 'running') playCompletionRingtone(audioRef.current, ringtoneSeconds);
    if (db.settings.browserNotifications) {
      const title = onBreak ? 'Break complete' : 'Focus session complete';
      const body = !cycle ? undefined : onBreak ? (activeLock ? 'Press Start in Timer to begin your next locked session.' : 'The next work session has started.')
        : completedWorkLabel(cycle);
      void notifyWorkspace(title, { body, tag: 'scheduler-focus-completion' });
    }
  };

  useEffect(() => {
    if (countingDown && running && elapsed >= duration && !(lockSessionActive && leftAtRef.current !== null)) {
      finishTimer();
    }
  });

  const guardCleanup = useRef<number>();
  // Back-gesture / accidental exit guard while locked.
  useLayoutEffect(() => {
    if (!lockSessionActive) return;
    window.clearTimeout(guardCleanup.current);
    const onPopState = () => {
      pushFocusLockGuard();
      setLockWarning('Hold the Give Up button for 3 seconds to end Focus Lock.');
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      // A development StrictMode remount must not trigger a back gesture.
      guardCleanup.current = window.setTimeout(() => {
        if (window.history.state?.focusLockGuard) {
          try { window.history.back(); } catch { /* Browser history is restricted. */ }
        }
      }, 0);
    };
  }, [lockSessionActive]);

  const reconciled = useRef(false);
  // App-switch / backgrounding detection while Focus Lock is actively running.
  useLayoutEffect(() => {
    if (!lockSessionActive || startedAt === undefined || !sessionLockMode) return;

    const finishAway = (leftAt: number, now: number) => {
      leftAtRef.current = null;
      setLeftAt(null);
      const awayMs = Math.max(0, now - leftAt);
      const exceedsGrace = now < leftAt || awayMs > grace * 1000;
      const awayDelta = Math.ceil(awayMs / 1000);
      const stats = {
        distractionCount: lockStats.current.distractionCount + 1,
        awaySeconds: lockStats.current.awaySeconds + awayDelta,
      };
      lockStats.current = stats;
      if (sessionLockMode !== 'strict' || !exceedsGrace) {
        setDistractionCount(stats.distractionCount);
        setAwaySeconds(stats.awaySeconds);
        persist();
        setLockWarning(`Away for ${awayDelta}s. ${sessionLockMode === 'strict' ? 'Back within grace.' : 'Welcome back.'}`);
        return;
      }

      completedStart.current = startedAt;
      const elapsedBeforeLeave = pausedMs + Math.max(0, leftAt - startedAt);
      const loggedSeconds = Math.min(duration, Math.floor(elapsedBeforeLeave / 1000));
      recordFocusSession(sessionSubject ?? '', loggedSeconds, mode, sessionChapter, sessionRevision, {
        focusLockMode: sessionLockMode,
        avoidedDistractions: sessionDistractions,
        ...stats,
        interrupted: true,
      });
      clearLockSessionState();
      setInterruptedSummary({
        title: `Session broken (left app for ${awayDelta}s)`,
        detail: `Strict allows up to ${grace}s away. Logged ${formatDuration(loggedSeconds)} as Interrupted with no completion credit.`,
      });
    };

    const markLeft = () => {
      const now = Date.now();
      if (leftAtRef.current !== null || completedStart.current === startedAt) return;
      if (pausedMs + Math.max(0, now - startedAt) >= duration * 1000) return;
      leftAtRef.current = now;
      setLeftAt(now);
      persist();
      if (sessionLockMode === 'strict') pulse(25);
      void notifyWorkspace('Focus Lock active', {
        body: buildFocusLockNudge(sessionDistractions, sessionLockMode, grace),
        tag: 'scheduler-focus-lock-nudge',
      });
    };

    let blurTimer: number | undefined;
    const onBlur = () => {
      window.clearTimeout(blurTimer);
      blurTimer = window.setTimeout(() => {
        if (!document.hasFocus()) markLeft();
      }, 1000);
    };
    const markReturned = () => {
      window.clearTimeout(blurTimer);
      const leftAt = leftAtRef.current;
      if (leftAt === null || document.visibilityState !== 'visible') return;
      finishAway(leftAt, Date.now());
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') markLeft();
      else if (document.visibilityState === 'visible') markReturned();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onBlur);
    window.addEventListener('pagehide', markLeft);
    window.addEventListener('focus', markReturned);
    window.addEventListener('pageshow', markReturned);

    if (saved && !reconciled.current) {
      reconciled.current = true;
      markReturned();
    }
    // If window stays visible but unfocused (e.g., split-screen or desktop emulation) in strict mode, enforce grace timeout.
    const graceCheck = window.setInterval(() => {
      const leftAt = leftAtRef.current;
      if (leftAt === null || sessionLockMode !== 'strict' || document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - leftAt > grace * 1000) finishAway(leftAt, now);
    }, 500);

    return () => {
      window.clearInterval(graceCheck);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.clearTimeout(blurTimer);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pagehide', markLeft);
      window.removeEventListener('focus', markReturned);
      window.removeEventListener('pageshow', markReturned);
    };
  }, [
    grace, persist, saved, lockSessionActive,
    startedAt,
    pausedMs,
    duration,
    mode,
    sessionSubject,
    sessionChapter,
    sessionRevision,
    sessionLockMode,
    sessionDistractions,
    recordFocusSession,
    clearLockSessionState,
  ]);

  const startOrPause = () => {
    if (leftAtRef.current !== null || (running && lockSessionActive && sessionLockMode === 'strict' && noPause)) return;
    setRecovered(false);
    const now = Date.now();
    if (startedAt !== undefined) {
      const total = pausedMs + Math.max(0, now - startedAt);
      if (countingDown && total >= duration * 1000) {
        finishTimer();
        return;
      }
      setPausedMs(total);
      leftAtRef.current = null;
      setStartedAt(undefined);
      return;
    }
    if (countingDown && !db.settings.focusMuted) prepareAudio();
    const shouldLock = isMobilePwa && countingDown && lockEnabled && sessionSubject === undefined;
    if (sessionSubject === undefined) {
      setPolicy({ grace, noPause });
      setInterruptedSummary(undefined);
      if (countingDown && db.settings.pomodoroCycle) {
        setCycle({ ...pomodoroPreferences(db.settings), phase: 'work', workDuration: duration, completedWork: 0 });
      }
      setSessionSubject(focusSubject);
      setSessionChapter(activePlan ? undefined : selectedChapter?.id);
      setSessionRevision(activePlan && revisionChapter ? { planId: activePlan.id, chapterId: revisionChapter.id } : undefined);
      if (shouldLock) {
        setSessionLockMode(lockMode);
        setSessionDistractions(avoidedDistractions);
        setDistractionCount(0);
        setAwaySeconds(0);
        setLockWarning(undefined);
      } else {
        setSessionLockMode(undefined);
        setSessionDistractions([]);
      }
    }
    if (cycle?.waitingForWork) setCycle({ ...cycle, waitingForWork: false });
    if (shouldLock || (sessionLockMode && !onBreak)) {
      pushFocusLockGuard();
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        const request = document.documentElement.requestFullscreen();
        fullscreenRequest.current = request;
        void request.catch(() => {
          if (fullscreenRequest.current === request) fullscreenRequest.current = undefined;
        });
      }
    }
    setShowZero(false);
    setClock(now);
    setStartedAt(now);
  };

  const reset = (save: boolean) => {
    if (save && elapsed > 0 && !onBreak) logSessionTime(elapsed);
    if (cycle) setDuration(cycle.workDuration);
    clearLockSessionState();
    setResetPending(false);
    setShowZero(true);
  };

  const confirmGiveUp = (reason: string) => {
    const now = Date.now();
    const totalMs = pausedMs + (startedAt === undefined ? 0 : Math.max(0, now - startedAt));
    const loggedSeconds = Math.min(duration, Math.floor(totalMs / 1000));
    if (startedAt !== undefined) completedStart.current = startedAt;
    recordFocusSession(sessionSubject ?? '', loggedSeconds, mode, sessionChapter, sessionRevision, {
      focusLockMode: sessionLockMode,
      avoidedDistractions: sessionDistractions,
      ...lockStats.current,
      interrupted: true,
      note: `Ended early: ${reason}`,
    });
    if (cycle) setDuration(cycle.workDuration);
    clearLockSessionState();
    setInterruptedSummary({
      title: 'Focus Lock ended early',
      detail: `Reason: ${reason}. Recorded in Study Log with no completion credit.`,
    });
  };

  const requestReset = () => {
    const now = Date.now();
    const total = pausedMs + (startedAt === undefined ? 0 : Math.max(0, now - startedAt));
    if (countingDown && running && total >= duration * 1000) {
      finishTimer();
      return;
    }
    if (total >= 1000 && !onBreak) {
      setPausedMs(total);
      setStartedAt(undefined);
      setResetPending(true);
    } else {
      reset(false);
    }
  };

  const applyDuration = (event: FormEvent) => {
    event.preventDefault();
    if (!countingDown || !inputSeconds || sessionSubject !== undefined) return;
    setDuration(inputSeconds);
    setShowZero(false);
    updateSettings({ pomodoroSeconds: inputSeconds, pomodoroMinutes: inputSeconds / 60 });
  };

  const time = formatDuration(countingDown ? (showZero ? 0 : duration - elapsed) : elapsed);
  useEffect(() => {
    if (!running) return;
    const runningTitle = `${time} · ${pageTitle} | Scheduler.ai`;
    document.title = runningTitle;
    return () => {
      if (document.title === runningTitle) document.title = `${pageTitle} | Scheduler.ai`;
    };
  }, [running, time, pageTitle]);

  const startButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!visible || lockSessionActive) return;
    const onSpace = (event: KeyboardEvent) => {
      if (event.key !== ' ' || event.repeat || event.isComposing || event.defaultPrevented ||
        event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
        document.querySelector('dialog[open], [aria-modal="true"], [role="menu"]') ||
        (event.target instanceof Element && event.target.closest('input, textarea, select, button, a, summary, [contenteditable], [role="button"], [role="tab"]'))) return;
      event.preventDefault();
      startButton.current?.click();
    };
    window.addEventListener('keydown', onSpace);
    return () => window.removeEventListener('keydown', onSpace);
  }, [visible, lockSessionActive]);

  if (!visible && !lockSessionActive) return null;

  const loggedTime = formatElapsed(studentFocusSessions.reduce((sum, session) => sum + creditedSessionSeconds(session), 0));
  const progress = countingDown ? elapsed / duration * 100 : 0;
  const cycleLabel = cycle && `Session ${(Math.max(0, cycle.completedWork - (onBreak ? 1 : 0)) % cycle.sessionsPerLongBreak) + 1} of ${cycle.sessionsPerLongBreak}`;
  const remaining = leftAt === null ? 0 : Math.max(0, Math.ceil((leftAt + grace * 1000 - clock) / 1000));

  const phaseLabel = cycle?.phase === 'short' ? 'Short break' : cycle?.phase === 'long' ? 'Long break' : 'Work';
  const activeLockSubtitle = sessionRevision
    ? revisionItems.find(({ id }) => id === sessionRevision.chapterId)?.title
    : sessionChapter
      ? (() => {
          const ch = syllabus.chapters.find(({ id }) => id === sessionChapter);
          return ch ? chapterTitle(ch) : undefined;
        })()
      : undefined;

  return (
    <>
      <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#2B2D26] dark:text-text-primary">{workspaceLabels.timer}</h1>
        <p className="mt-0.5 text-sm text-[#6B705C] dark:text-text-secondary">
          Choose a {workspaceLabels.category.toLowerCase()} and start a countdown or track elapsed time.
        </p>
      </div>

      {storageError && <p role="alert">Device storage is unavailable. This session may be lost if you close Scheduler.ai.</p>}
      {recovered && <Card role="status" className="p-4">Session restored at the last saved time. Press Start to continue or Reset to end it.</Card>}
      {interruptedSummary && (
        <Card role="status" className="border-danger-text/30 bg-danger-bg/60 p-4 dark:bg-danger-bg">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-danger-text" aria-hidden="true" />
              <div>
                <p className="text-sm font-bold text-danger-text">{interruptedSummary.title}</p>
                <p className="mt-0.5 text-xs text-text-secondary">{interruptedSummary.detail}</p>
              </div>
            </div>
            <Button type="button" size="sm" variant="ghost" onClick={() => setInterruptedSummary(undefined)}>
              Dismiss
            </Button>
          </div>
        </Card>
      )}

      <div className="flex flex-wrap gap-4">
        <Card className="flex min-w-0 flex-[3_1_19rem] flex-col justify-center bg-gradient-to-b from-bg-card to-bg-main/45 p-4 sm:p-6">
          <div className="mx-auto flex w-full max-w-xl flex-col items-center text-center">
            <div role="group" aria-label="Focus mode" className="mb-4 flex w-full max-w-64 gap-1 rounded-full border border-border-subtle bg-bg-elevated p-1">
              {(['timer', 'stopwatch'] as const).map((option) => (
                <Button key={option} type="button" size="sm" variant={mode === option ? 'primary' : 'ghost'}
                  className="flex-1" aria-pressed={mode === option} disabled={sessionSubject !== undefined}
                  onClick={() => {
                    setMode(option);
                    setShowZero(false);
                  }}>
                  {option === 'timer' ? 'Timer' : 'Stopwatch'}
                </Button>
              ))}
            </div>
            {countingDown && (cycle || db.settings.pomodoroCycle) && <p role="status" className="mb-3 text-sm font-semibold">
              Pomodoro · {phaseLabel}{cycleLabel && ` · ${cycleLabel}`}
            </p>}
            <div
              className="grid aspect-square w-full max-w-[min(14rem,45dvh)] place-items-center rounded-full p-4 shadow-inner sm:max-w-60"
              style={{ background: `conic-gradient(var(--accent-primary) ${progress}%, var(--accent-secondary-tint) ${progress}% 100%)` }}
            >
              <div className="grid h-full w-full place-items-center rounded-full bg-[#FEFAE0] dark:bg-bg-card">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-[#6B705C] dark:text-text-secondary">{countingDown ? 'Time remaining' : 'Elapsed time'}</p>
                  <p role="timer" className="mt-1 text-[clamp(1.35rem,7vw,3rem)] font-extrabold tracking-tight tabular-nums text-[#2B2D26] dark:text-text-primary sm:text-[2.4rem]">{time}</p>
                  <p className="mt-2 text-xs font-semibold text-[#7D552D] dark:text-holiday-text">{countingDown ? Math.round(progress) + '% of this session' : 'HRS : MIN : SEC'}</p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex sm:mt-7 flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                ref={startButton} aria-keyshortcuts="Space"
                onClick={startOrPause}
                disabled={sessionSubject === undefined && !!activePlan && !revisionChapter}
                className="inline-flex h-14 min-w-36 items-center justify-center gap-2 rounded-full bg-[#3A422E] px-6 text-sm font-bold text-[#FEFAE0] shadow-sm transition hover:bg-[#2B2D26] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-accent-primary dark:text-bg-main"
              >
                {running ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                {running ? 'Pause' : 'Start'}
              </button>
              <button
                type="button"
                onClick={requestReset}
                className="grid h-14 w-14 place-items-center rounded-full border border-[#E5DEC9] text-[#2B2D26] transition hover:bg-[#FAEDCD] dark:border-border-subtle dark:text-text-primary dark:hover:bg-bg-elevated"
                aria-label="Reset" title="Reset"
              >
                <RotateCcw className="h-5 w-5" />
              </button>
            </div>
            {onBreak && <Button type="button" variant="outline" className="mt-3" onClick={() => {
              if (!sessionLockMode && !db.settings.focusMuted) prepareAudio();
              finishTimer(true);
            }}>Skip break</Button>}
            <p role="status" className="mt-4 text-xs font-semibold text-[#6B705C] dark:text-text-secondary">{sessions} completed {sessions === 1 ? 'session' : 'sessions'} this visit</p>
          </div>
        </Card>

        <Card id="focus-setup" tabIndex={-1} className="min-w-0 flex-[2_1_17rem] space-y-4 p-4 sm:p-5">
          <SectionHeading title="Session setup" icon={SlidersHorizontal} />
          <form onSubmit={applyDuration} className="space-y-3">
            <div className="grid gap-3">
              <label className="min-w-0 text-xs font-bold">
                Focus {workspaceLabels.category.toLowerCase()}
                <Select className="mt-1 block" disabled={sessionSubject !== undefined || !!revisionChapter} value={sessionSubject ?? focusSubject} onChange={(event) => { setSelected(event.target.value); setChapterId(''); }}>
                  {!focusSubjects.length && <option value="">Uncategorized</option>}
                  {focusSubjects.map((subject) => <option key={subject}>{subject}</option>)}
                </Select>
              </label>
              {focusRequest && sessionSubject !== undefined && <p role="status" className="text-sm text-text-secondary">
                The selected chapter will load after you finish or reset this session.
              </p>}
              {!activePlan && !!syllabus.chapters.length && <label className="min-w-0 text-xs font-bold">
                Syllabus chapter
                <Select className="mt-1 block" disabled={sessionSubject !== undefined} value={selectedChapter?.id ?? ''}
                  onChange={(event) => {
                    const chapter = syllabus.chapters.find(({ id }) => id === event.target.value);
                    if (chapter) setSelected(chapter.subject);
                    setChapterId(event.target.value);
                  }}>
                  <option value="">No linked chapter</option>
                  {syllabus.chapters.map((chapter) =>
                    <option key={chapter.id} value={chapter.id}>{chapter.subject} · {chapterTitle(chapter)}</option>)}
                </Select>
              </label>}
              {(plans.length > 0 || !!sessionRevision) && <label className="min-w-0 text-xs font-bold">
                Revision plan
                <Select aria-label="Revision plan" className="mt-1 block" disabled={sessionSubject !== undefined} value={sessionRevision?.planId ?? activePlan?.id ?? ''}
                  onChange={(event) => { setRevisionPlanId(event.target.value); setRevisionChapterId(''); }}>
                  <option value="">No revision plan</option>
                  {sessionRevision && !plans.some(({ id }) => id === sessionRevision.planId) &&
                    <option value={sessionRevision.planId}>{revisionPlans.find(({ id }) => id === sessionRevision.planId)?.name ?? 'Previous plan'}</option>}
                  {plans.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </Select>
              </label>}
              {(activePlan || sessionRevision) && <label className="min-w-0 text-xs font-bold">
                Revision subject and chapter
                <Select aria-label="Revision subject and chapter" className="mt-1 block" disabled={sessionSubject !== undefined} value={sessionRevision?.chapterId ?? revisionChapter?.id ?? ''}
                  onChange={(event) => setRevisionChapterId(event.target.value)}>
                  <option value="">Choose a chapter</option>
                  {sessionRevision && !planChapters.some(({ id }) => id === sessionRevision.chapterId) &&
                    <option value={sessionRevision.chapterId}>{revisionItems.find(({ id }) => id === sessionRevision.chapterId)?.title ?? 'Previous chapter'}</option>}
                  {planChapters.map(({ id, subject, title }) => <option key={id} value={id}>{subject} · {title}</option>)}
                </Select>
              </label>}
              {countingDown && <>
                <DurationFields value={inputSeconds} onChange={setInputSeconds} disabled={sessionSubject !== undefined} />
                <Button type="submit" variant="outline" className="justify-self-end rounded-xl" disabled={!inputSeconds || sessionSubject !== undefined}><TimerReset className="h-4 w-4 shrink-0" />Set timer</Button>
              </>}
              {isMobilePwa && countingDown && (
                <FocusLockSetup
                  grace={grace} noPause={noPause}
                  enabled={lockEnabled}
                  onEnabledChange={setLockEnabled}
                  lockMode={lockMode}
                  onLockModeChange={setLockMode}
                  selectedDistractions={avoidedDistractions}
                  onSelectedDistractionsChange={setAvoidedDistractions}
                  disabled={sessionSubject !== undefined}
                />
              )}
            </div>
          </form>
        </Card>

      </div>

      {followUp && <FocusSessionFollowUp key={followUp.id} session={followUp} remaining={followUps.length}
        onClose={() => setFollowUps((items) => items.slice(1))} />}
      <button type="button" aria-haspopup="dialog" onClick={() => openLog()}
        className="mobile-glass-card flex w-full items-center gap-3 rounded-[20px] border border-border-subtle bg-bg-card p-4 text-left transition-colors hover:bg-bg-elevated sm:px-5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-success-bg text-success-text">
          <BookOpen size={17} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-bold">Study Log</span>
          <span className="block text-xs text-text-secondary">{loggedTime} logged</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-text-secondary" aria-hidden="true" />
      </button>

      {logOpen && <FocusLog sessionId={logSession} onClose={() => setLogOpen(false)} />}
      {resetPending && <Modal open title="Log focus session?" onClose={() => setResetPending(false)}>
        <p className="text-sm text-text-secondary">You have {formatDuration(elapsed)} of focus time. Save or discard it before resetting.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="button" onClick={() => reset(true)}>Save to Log &amp; Reset</Button>
          <Button type="button" variant="outline" onClick={() => reset(false)}>Discard &amp; Reset</Button>
        </div>
      </Modal>}
      </div>

      {lockSessionActive && sessionLockMode && (
        <FocusLockOverlay
          subject={sessionSubject ?? focusSubject}
          subtitle={activeLockSubtitle}
          lockMode={sessionLockMode}
          avoidedDistractions={sessionDistractions}
          distractionCount={distractionCount}
          awaySeconds={awaySeconds}
          grace={grace} noPause={sessionLockMode === 'strict' && noPause} cycleLabel={cycleLabel}
          warning={storageError ? 'Device storage unavailable. Recovery may fail.' : leftAt !== null && sessionLockMode === 'strict'
            ? `Return to Scheduler.ai · ${remaining}s left` : lockWarning}
          formattedTime={time}
          progress={progress}
          running={running}
          giveUpOpen={giveUpOpen}
          onTogglePause={startOrPause}
          onOpenGiveUp={() => setGiveUpOpen(true)}
          onCancelGiveUp={() => setGiveUpOpen(false)}
          onConfirmGiveUp={confirmGiveUp}
        />
      )}
    </>
  );
}
