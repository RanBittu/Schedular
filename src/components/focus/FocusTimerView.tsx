import React, { useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw, TimerReset } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { Button, Card, Input, Select } from '@/components/ui/Primitives';

export function FocusTimerView() {
  const { studentStudyDays, today, studentFocusSessions, db, updateSettings, recordFocusSession } = useScheduler();
  const defaultMinutes = db.settings.pomodoroMinutes || 25;
  const suggestedSubject = useMemo(
    () => studentStudyDays.find((item) => item.date === today)?.subject ?? studentStudyDays[0]?.subject ?? 'Focus session',
    [studentStudyDays, today]
  );
  const subjects = useMemo(
    () => Array.from(new Set(studentStudyDays.map((item) => item.subject))).filter(Boolean),
    [studentStudyDays]
  );
  const [minutesInput, setMinutesInput] = useState(String(defaultMinutes));
  const [duration, setDuration] = useState(defaultMinutes);
  const [secondsLeft, setSecondsLeft] = useState(defaultMinutes * 60);
  const [running, setRunning] = useState(false);
  const [sessions, setSessions] = useState(0);
  const [focusSubject, setFocusSubject] = useState(suggestedSubject);

  useEffect(() => {
    if (!subjects.includes(focusSubject)) setFocusSubject(suggestedSubject);
  }, [focusSubject, subjects, suggestedSubject]);

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [running]);

  useEffect(() => {
    if (!running || secondsLeft !== 0) return;
    setRunning(false);
    setSessions((count) => count + 1);
    setSecondsLeft(duration * 60);
    recordFocusSession(focusSubject, duration);
  }, [duration, focusSubject, recordFocusSession, running, secondsLeft]);

  const applyMinutes = (event: React.FormEvent) => {
    event.preventDefault();
    const next = Math.round(Number(minutesInput));
    if (!Number.isFinite(next) || next < 1 || next > 180) return;
    setRunning(false);
    setDuration(next);
    setSecondsLeft(next * 60);
    updateSettings({ pomodoroMinutes: next });
  };

  const progress = Math.max(0, Math.min(100, ((duration * 60 - secondsLeft) / (duration * 60)) * 100));
  const formatted = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#2B2D26] dark:text-text-primary">Focus Timer</h1>
        <p className="mt-0.5 text-sm text-[#6B705C] dark:text-text-secondary">
          Choose a subject, then keep a focused session. Your chosen duration becomes the default.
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
                <p className="mt-1 text-[clamp(1.8rem,9vw,3rem)] font-extrabold tracking-tight tabular-nums text-[#2B2D26] dark:text-text-primary sm:text-6xl">{formatted}</p>
                <p className="mt-2 text-xs font-semibold text-[#7D552D] dark:text-holiday-text">{Math.round(progress)}% of this session</p>
              </div>
            </div>
          </div>

          <div className="mt-4 flex sm:mt-7 flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setRunning((value) => !value)}
              className="inline-flex h-14 min-w-36 items-center justify-center gap-2 rounded-full bg-[#3A422E] px-6 text-sm font-bold text-[#FEFAE0] shadow-sm transition hover:bg-[#2B2D26] dark:bg-accent-primary dark:text-bg-main"
            >
              {running ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
              {running ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              onClick={() => { setRunning(false); setSecondsLeft(duration * 60); }}
              className="grid h-14 w-14 place-items-center rounded-full border border-[#E5DEC9] text-[#2B2D26] transition hover:bg-[#FAEDCD] dark:border-border-subtle dark:text-text-primary dark:hover:bg-bg-elevated"
              aria-label="Reset timer"
            >
              <RotateCcw className="h-5 w-5" />
            </button>
          </div>
          <p className="mt-4 text-xs font-semibold text-[#6B705C] dark:text-text-secondary">{sessions} completed {sessions === 1 ? 'session' : 'sessions'} this visit</p>
        </div>

        <form onSubmit={applyMinutes} className="mx-auto mt-5 flex sm:mt-9 max-w-xl flex-wrap items-end justify-center gap-2 rounded-2xl bg-[#FAEDCD]/55 p-4 dark:bg-bg-elevated">
          <label className="w-full sm:w-44 text-left text-xs font-bold text-[#2B2D26] dark:text-text-primary">
            Focus subject
            <Select className="mt-1.5" value={focusSubject} onChange={(event) => setFocusSubject(event.target.value)}>
              {(subjects.length ? subjects : [suggestedSubject]).map((subject) => (
                <option key={subject} value={subject}>{subject}</option>
              ))}
            </Select>
          </label>
          <label className="w-full sm:w-36 text-left text-xs font-bold text-[#2B2D26] dark:text-text-primary">
            Custom minutes
            <Input className="mt-1.5" type="number" min="1" max="180" value={minutesInput} onChange={(event) => setMinutesInput(event.target.value)} />
          </label>
          <Button type="submit" variant="secondary"><TimerReset className="h-4 w-4" />Set timer</Button>
        </form>

        <div className="mx-auto mt-5 max-w-xl rounded-2xl border border-[#EDE6D0] p-4 dark:border-border-subtle">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#6B705C] dark:text-text-secondary">Recent focus sessions</p>
            <p className="text-xs font-semibold text-[#3A422E] dark:text-success-text">
              {studentFocusSessions.reduce((sum, session) => sum + session.durationMinutes, 0)} minutes logged
            </p>
          </div>
          {studentFocusSessions.length === 0 ? (
            <p className="mt-2 text-xs text-[#6B705C] dark:text-text-secondary">Completed sessions will be saved here by subject.</p>
          ) : (
            <div className="mt-2 space-y-1.5">
              {studentFocusSessions.slice(-3).reverse().map((session) => (
                <div key={session.id} className="flex items-center justify-between text-xs text-[#2B2D26] dark:text-text-primary">
                  <span className="font-semibold">{session.subject}</span>
                  <span className="text-[#6B705C] dark:text-text-secondary">{session.durationMinutes} min · {new Date(session.completedAt).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
