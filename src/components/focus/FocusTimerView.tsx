import { chapterTitle } from '@/services/syllabus';
import { openSearchSection, useSearchRequest } from '@/components/layout/searchNavigation';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { BookOpen, ChevronRight, Pause, Play, RotateCcw, SlidersHorizontal, TimerReset } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { Button, Card, Modal, Select } from '@/components/ui/Primitives';

import { focusDuration, focusRingtoneDuration, formatDuration, formatElapsed, sessionSeconds } from '@/services/focusTime';
import { revisionTree } from '@/services/revision';
import type { RevisionLink } from '@/types/revision';
import type { FocusMode } from '@/types/scheduler';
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

export function FocusTimerView({ visible }: { visible: boolean }) {
  const { studentStudyDays, today, studentFocusSessions, db, subjectOptions, workspaceLabels, updateSettings, recordFocusSession, syllabus, revisionPlans, revisionItems, focusRequest, clearFocusRequest } = useScheduler();
  const defaultSeconds = focusDuration(db.settings);
  const ringtoneSeconds = focusRingtoneDuration(db.settings);
  const todaySubject = studentStudyDays.find((item) => item.date === today && subjectOptions.includes(item.subject))?.subject;
  const suggestedSubject = todaySubject ?? subjectOptions[0] ?? '';
  const [inputSeconds, setInputSeconds] = useState(defaultSeconds);
  const [duration, setDuration] = useState(defaultSeconds);
  const [mode, setMode] = useState<FocusMode>('timer');
  const [startedAt, setStartedAt] = useState<number>();
  const [pausedMs, setPausedMs] = useState(0);
  const [clock, setClock] = useState(0);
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
  const [selected, setSelected] = useState(suggestedSubject);
  const [chapterId, setChapterId] = useState('');
  const [revisionPlanId, setRevisionPlanId] = useState('');
  const [revisionChapterId, setRevisionChapterId] = useState('');
  const plans = revisionPlans.filter((plan) => !plan.archived);
  const activePlan = plans.find(({ id }) => id === revisionPlanId);
  const planChapters = activePlan ? revisionTree(revisionItems.filter(({ planId }) => planId === activePlan.id))
    .flatMap(({ chapters }) => chapters.filter(({ chapter, topics }) => chapter.selected || topics.some(({ selected }) => selected))
      .map(({ chapter }) => chapter)) : [];
  const revisionChapter = planChapters.find(({ id }) => id === revisionChapterId);
  const selectedChapter = syllabus.chapters.find(({ id }) => id === chapterId);
  const focusSubject = revisionChapter?.subject ?? selectedChapter?.subject ?? (subjectOptions.includes(selected) ? selected : suggestedSubject);

  const [sessionChapter, setSessionChapter] = useState<string>();
  const [sessionRevision, setSessionRevision] = useState<RevisionLink>();
  const running = startedAt !== undefined;
  const [sessionSubject, setSessionSubject] = useState<string>();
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
  const audioRef = useRef<AudioContext>();
  const completedStart = useRef<number>();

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

  const finishTimer = () => {
    if (startedAt === undefined || completedStart.current === startedAt) return;
    completedStart.current = startedAt;
    setStartedAt(undefined);
    setPausedMs(0);
    setSessionSubject(undefined);
    setSessionRevision(undefined);
    setShowZero(false);
    setSessions((count) => count + 1);
    recordFocusSession(sessionSubject ?? '', duration, 'timer', sessionChapter, sessionRevision);
    if (audioRef.current?.state === 'running') playCompletionRingtone(audioRef.current, ringtoneSeconds);
  };

  useEffect(() => {
    if (countingDown && running && elapsed >= duration) finishTimer();
  });

  const startOrPause = () => {
    const now = Date.now();
    if (startedAt !== undefined) {
      const total = pausedMs + Math.max(0, now - startedAt);
      if (countingDown && total >= duration * 1000) {
        finishTimer();
        return;
      }
      setPausedMs(total);
      setStartedAt(undefined);
      return;
    }
    if (countingDown) prepareAudio();
    if (sessionSubject === undefined) {
      setSessionSubject(focusSubject);
      setSessionChapter(activePlan ? undefined : selectedChapter?.id);
      setSessionRevision(activePlan && revisionChapter ? { planId: activePlan.id, chapterId: revisionChapter.id } : undefined);
    }
    setShowZero(false);
    setClock(now);
    setStartedAt(now);
  };

  const reset = (save: boolean) => {
    if (save && elapsed > 0) {
      recordFocusSession(sessionSubject ?? '', elapsed, mode, sessionChapter, sessionRevision);
      setSessions((count) => count + 1);
    }
    setStartedAt(undefined);
    setPausedMs(0);
    setSessionSubject(undefined);
    setSessionRevision(undefined);
    setResetPending(false);
    setShowZero(true);
  };

  const requestReset = () => {
    const now = Date.now();
    const total = pausedMs + (startedAt === undefined ? 0 : Math.max(0, now - startedAt));
    if (countingDown && running && total >= duration * 1000) {
      finishTimer();
      return;
    }
    if (total >= 1000) {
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

  if (!visible) return null;

  const loggedTime = formatElapsed(studentFocusSessions.reduce((sum, session) => sum + sessionSeconds(session), 0));
  const progress = countingDown ? elapsed / duration * 100 : 0;
  const formatted = formatDuration(countingDown ? (showZero ? 0 : duration - elapsed) : elapsed);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#2B2D26] dark:text-text-primary">{workspaceLabels.timer}</h1>
        <p className="mt-0.5 text-sm text-[#6B705C] dark:text-text-secondary">
          Choose a {workspaceLabels.category.toLowerCase()} and start a countdown or track elapsed study time.
        </p>
      </div>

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
            <div
              className="grid aspect-square w-full max-w-[min(14rem,45dvh)] place-items-center rounded-full p-4 shadow-inner sm:max-w-60"
              style={{ background: `conic-gradient(var(--accent-primary) ${progress}%, var(--accent-secondary-tint) ${progress}% 100%)` }}
            >
              <div className="grid h-full w-full place-items-center rounded-full bg-[#FEFAE0] dark:bg-bg-card">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-[#6B705C] dark:text-text-secondary">{countingDown ? 'Time remaining' : 'Elapsed time'}</p>
                  <p role="timer" className="mt-1 text-[clamp(1.35rem,7vw,3rem)] font-extrabold tracking-tight tabular-nums text-[#2B2D26] dark:text-text-primary sm:text-[2.4rem]">{formatted}</p>
                  <p className="mt-2 text-xs font-semibold text-[#7D552D] dark:text-holiday-text">{countingDown ? Math.round(progress) + '% of this session' : 'HRS : MIN : SEC'}</p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex sm:mt-7 flex-wrap items-center justify-center gap-3">
              <button
                type="button"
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
            </div>
          </form>
        </Card>

      </div>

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
  );
}
