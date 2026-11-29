import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Pause, Play, RotateCcw, TimerReset } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { Button, Card, Select } from '@/components/ui/Primitives';

import { focusDuration, focusRingtoneDuration, formatDuration, formatElapsed, sessionSeconds } from '@/services/focusTime';
import { DurationFields } from './DurationFields';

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
  const { studentStudyDays, today, studentFocusSessions, db, categories, subjectOptions, workspaceLabels, updateSettings, recordFocusSession } = useScheduler();
  const defaultSeconds = focusDuration(db.settings);
  const ringtoneSeconds = focusRingtoneDuration(db.settings);
  const todaySubject = studentStudyDays.find((item) => item.date === today && subjectOptions.includes(item.subject))?.subject;
  const suggestedSubject = todaySubject ?? subjectOptions[0] ?? '';
  const [inputSeconds, setInputSeconds] = useState(defaultSeconds);
  const [duration, setDuration] = useState(defaultSeconds);
  const [secondsLeft, setSecondsLeft] = useState(defaultSeconds);
  const [deadline, setDeadline] = useState<number>();
  const [sessions, setSessions] = useState(0);
  const [selected, setSelected] = useState(suggestedSubject);
  const focusSubject = subjectOptions.includes(selected) ? selected : suggestedSubject;
  const running = deadline !== undefined;
  const [runningCategory, setRunningCategory] = useState<string>();
  const [appliedDefault, setAppliedDefault] = useState(defaultSeconds);
  const audioRef = useRef<AudioContext>();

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
    if (defaultSeconds === appliedDefault || running) return;
    setAppliedDefault(defaultSeconds);
    setInputSeconds(defaultSeconds);
    setDuration(defaultSeconds);
    setSecondsLeft(defaultSeconds);
    setRunningCategory(undefined);
  }, [defaultSeconds, appliedDefault, running]);

  useEffect(() => {
    if (deadline === undefined) return;
    const tick = () => setSecondsLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    const interval = window.setInterval(tick, 200);
    document.addEventListener('visibilitychange', tick);
    return () => { window.clearInterval(interval); document.removeEventListener('visibilitychange', tick); };
  }, [deadline]);

  useEffect(() => {
    if (!running || secondsLeft !== 0) return;
    setDeadline(undefined);
    setSessions((count) => count + 1);
    setSecondsLeft(duration);
    recordFocusSession(categories.find(({ id }) => id === runningCategory)?.name ?? '', duration);
    setRunningCategory(undefined);
    if (audioRef.current?.state === 'running') playCompletionRingtone(audioRef.current, ringtoneSeconds);
  }, [categories, duration, recordFocusSession, ringtoneSeconds, running, runningCategory, secondsLeft]);

  const applyDuration = (event: FormEvent) => {
    event.preventDefault();
    if (!inputSeconds) return;
    setDeadline(undefined);
    setDuration(inputSeconds);
    setSecondsLeft(inputSeconds);
    setRunningCategory(undefined);
    updateSettings({ pomodoroSeconds: inputSeconds, pomodoroMinutes: inputSeconds / 60 });
  };

  if (!visible) return null;

  const progress = Math.max(0, Math.min(100, ((duration - secondsLeft) / duration) * 100));
  const formatted = formatDuration(secondsLeft);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#2B2D26] dark:text-text-primary">{workspaceLabels.timer}</h1>
        <p className="mt-0.5 text-sm text-[#6B705C] dark:text-text-secondary">
          Choose a {workspaceLabels.category.toLowerCase()} and set a session up to 99 hours, 59 minutes, and 59 seconds.
        </p>
      </div>

      <Card className="p-3 sm:p-10">
        <div className="mx-auto flex max-w-xl flex-col items-center text-center">
          <div
            className="grid aspect-square w-full max-w-[min(14rem,45dvh)] place-items-center rounded-full p-4 shadow-inner sm:max-w-72"
            style={{ background: `conic-gradient(var(--accent-primary) ${progress}%, var(--accent-secondary-tint) ${progress}% 100%)` }}
          >
            <div className="grid h-full w-full place-items-center rounded-full bg-[#FEFAE0] dark:bg-bg-card">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#6B705C] dark:text-text-secondary">Time remaining</p>
                <p className="mt-1 text-[clamp(1.35rem,7vw,3rem)] font-extrabold tracking-tight tabular-nums text-[#2B2D26] dark:text-text-primary sm:text-[2.85rem]">{formatted}</p>
                <p className="mt-2 text-xs font-semibold text-[#7D552D] dark:text-holiday-text">{Math.round(progress)}% of this session</p>
              </div>
            </div>
          </div>

          <div className="mt-4 flex sm:mt-7 flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (deadline === undefined) {
                  prepareAudio();
                  setRunningCategory(categories.find(({ name }) => name === focusSubject)?.id);
                  setDeadline(Date.now() + secondsLeft * 1000);
                }
                else {
                  const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
                  setSecondsLeft(remaining);
                  if (remaining) setDeadline(undefined);
                }
              }}
              className="inline-flex h-14 min-w-36 items-center justify-center gap-2 rounded-full bg-[#3A422E] px-6 text-sm font-bold text-[#FEFAE0] shadow-sm transition hover:bg-[#2B2D26] dark:bg-accent-primary dark:text-bg-main"
            >
              {running ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
              {running ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              onClick={() => { setDeadline(undefined); setSecondsLeft(duration); setRunningCategory(undefined); }}
              className="grid h-14 w-14 place-items-center rounded-full border border-[#E5DEC9] text-[#2B2D26] transition hover:bg-[#FAEDCD] dark:border-border-subtle dark:text-text-primary dark:hover:bg-bg-elevated"
              aria-label="Reset timer"
            >
              <RotateCcw className="h-5 w-5" />
            </button>
          </div>
          <p role="status" className="mt-4 text-xs font-semibold text-[#6B705C] dark:text-text-secondary">{sessions} completed {sessions === 1 ? 'session' : 'sessions'} this visit</p>
        </div>

        <form onSubmit={applyDuration} className="focus-timer-form mx-auto mt-5 max-w-2xl rounded-2xl bg-[#FAEDCD]/55 p-3 dark:bg-bg-elevated sm:mt-7 sm:p-4">
          <div className="focus-timer-fields grid items-end gap-3">
            <label className="min-w-0 text-xs font-bold">
              Focus {workspaceLabels.category.toLowerCase()}
              <Select className="mt-1 block" disabled={running} value={focusSubject} onChange={(event) => setSelected(event.target.value)}>
                {!subjectOptions.length && <option value="">Uncategorized</option>}
                {subjectOptions.map((subject) => <option key={subject}>{subject}</option>)}
              </Select>
            </label>
            <DurationFields value={inputSeconds} onChange={setInputSeconds} />
            <Button type="submit" variant="secondary" disabled={!inputSeconds}><TimerReset className="h-4 w-4 shrink-0" />Set timer</Button>
          </div>
        </form>

        <div className="mx-auto mt-5 max-w-2xl rounded-2xl border border-[#EDE6D0] p-4 dark:border-border-subtle">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#6B705C] dark:text-text-secondary">Recent focus sessions</p>
            <p className="text-xs font-semibold text-[#3A422E] dark:text-success-text">
              {formatElapsed(studentFocusSessions.reduce((sum, session) => sum + sessionSeconds(session), 0))} logged
            </p>
          </div>
          {studentFocusSessions.length === 0 ? (
            <p className="mt-2 text-xs text-[#6B705C] dark:text-text-secondary">Completed sessions will be saved here.</p>
          ) : (
            <div className="mt-2 space-y-1.5">
              {studentFocusSessions.slice(-3).reverse().map((session) => (
                <div key={session.id} className="flex items-center justify-between text-xs text-[#2B2D26] dark:text-text-primary">
                  <span className="font-semibold">{session.subject || 'Uncategorized'}</span>
                  <span className="text-[#6B705C] dark:text-text-secondary">{formatElapsed(sessionSeconds(session))} · {new Date(session.completedAt).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
