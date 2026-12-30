import { useEffect, useState } from 'react';
import { ArrowUpRight, CalendarDays, CheckCircle2, ChevronDown, Circle, Clock3, ListChecks, RefreshCw, Sparkles, Timer } from 'lucide-react';
import type { SearchRequest } from '@/components/layout/searchNavigation';
import { Button, Card } from '@/components/ui/Primitives';
import { visibleTodos } from '@/services/recurringTodos';
import { aiUnavailable, localFocus, schedulerAi } from '@/services/schedulerAi';
import { isReviewUseCase } from '@/services/workspaceModes';
import { useScheduler } from '@/store/SchedulerContext';
import { formatShortDate, getDayName, shiftIsoDate } from '@/utils/dateUtils';
import { useAiWorkspace } from './AiDrafts';

type Tone = 'morning' | 'evening';
type Brief = { summary: string; focus: string; snapshot: string };
type Props = { onNavigate: (request: SearchRequest) => void };
type Entry = { title: string; date: string; done: boolean; request: Extract<SearchRequest, { kind: 'record' }> };
const cache = new Map<string, Brief>();
const toneNow = (): Tone => new Date().getHours() >= 17 ? 'evening' : 'morning';

function Landscape({ evening }: { evening: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 64 64" className="size-12 shrink-0 rounded-full sm:size-14">
    <path fill={evening ? '#363957' : '#ffe5af'} d="M0 0h64v64H0z" />
    {evening ? <>
      <path fill="#ffedbe" d="M37 9a13 13 0 1 0 14 19A15 15 0 0 1 37 9Z" />
      <path fill="white" d="m14 14 1 4 4 1-4 1-1 4-1-4-4-1 4-1zm9-9 .8 3 3 .8-3 .8-.8 3-.8-3-3-.8 3-.8zM52 12h2v2h-2zM21 29h2v2h-2z" />
    </> : <>
      <circle cx="37" cy="26" r="17" fill="#ffce75" />
      <circle cx="37" cy="26" r="12" fill="#fff9dd" />
      <path d="M9 22q4-2 7 2 2-5 6-5m-4-7q3-1 5 2 1-4 5-4" fill="none" stroke="#765834" strokeWidth="1.6" strokeLinecap="round" />
    </>}
    <path fill={evening ? '#8a88b6' : '#dda062'} d="M0 40Q17 23 37 36T64 30V64H0Z" />
    <path fill={evening ? '#585e91' : '#909957'} d="M0 50C29 56 42 21 64 34V64H0Z" />
    <path fill={evening ? '#252d49' : '#465a39'} d="M0 36Q23 39 36 50T64 48V64H0Z" />
  </svg>;
}

export function AiBrief({ onNavigate }: Props) {
  const { isolated } = useScheduler();
  const demo = __SCHEDULER_DEV_SERVER__ && import.meta.env.DEV && isolated;
  const [tone, setTone] = useState(toneNow);
  const [manual, setManual] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const ai = useAiWorkspace();
  useEffect(() => {
    if (manual) return;
    const timer = window.setInterval(() => setTone(toneNow()), 60000);
    return () => window.clearInterval(timer);
  }, [manual]);
  const cacheKey = ai.key + '/' + tone;
  if (!ai.available && !demo) return null;
  return <Card className="overflow-hidden">
    {demo && <div role="group" aria-label="Demo brief preview"
      className="flex items-center justify-end gap-1 border-b border-border-subtle px-3 py-1 text-xs font-semibold">
      <span className="mr-auto text-text-secondary">Demo</span>
      {(['morning', 'evening'] as const).map(value => <button key={value} type="button"
        aria-pressed={tone === value} onClick={() => { setManual(true); setTone(value); }}
        className="min-h-10 rounded-xl px-3 text-text-secondary hover:bg-bg-elevated aria-pressed:bg-success-bg aria-pressed:text-success-text">
        {value === 'morning' ? 'Morning' : 'Evening'}
      </button>)}
    </div>}
    <BriefCard key={cacheKey} cacheKey={cacheKey} tone={tone} ai={ai} onNavigate={onNavigate}
      expanded={expanded} onExpand={setExpanded} />
  </Card>;
}

function BriefCard({ cacheKey, tone, ai, onNavigate, expanded, onExpand }: Props & {
  expanded: boolean; onExpand: (open: boolean) => void;
  cacheKey: string; tone: Tone; ai: ReturnType<typeof useAiWorkspace>;
}) {
  const { today, activeStudent, workspaceLabels, db, studentTests, studentStudyDays, studyDaysForDates,
    setActiveView, isViewAvailable } = useScheduler();
  const { client, context, message } = ai;
  const [brief, setBrief] = useState(() => cache.get(cacheKey));
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ snapshot: string; reason: string }>();
  const [panel, setPanel] = useState('');
  const evening = tone === 'evening';
  const hasSessions = context.destinations.includes('sessions');
  const hasTasks = context.destinations.includes('todos');
  const sessions = hasSessions ? studyDaysForDates([today]).filter(item => item.date === today && item.status !== 'holiday') : [];
  const lateSessions = hasSessions ? studentStudyDays.filter(item => item.date < today && !item.catchUpCompleted
    && ['pending', 'incomplete'].includes(item.status)) : [];
  const tasks = hasTasks ? visibleTodos(db.todos ?? [], today, today).filter(task => task.studentId === activeStudent.id) : [];
  const due = tasks.filter(task => task.dueDate === today);
  const lateTasks = tasks.filter(task => !task.completed && task.dueDate < today);
  const nextTasks = tasks.filter(task => !task.completed && task.dueDate > today)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 5);
  const tests = context.destinations.includes('tests') ? studentTests.filter(test =>
    (test.kind === 'review') === isReviewUseCase(context.mode) && test.date >= today && test.status === 'pending').slice(0, 5) : [];
  const sessionEntry = (item: typeof sessions[number]): Entry => ({
    title: item.topic, date: item.date, done: item.status === 'completed' || !!item.catchUpCompleted,
    request: { view: 'planner', kind: 'record', id: item.id, date: item.date },
  });
  const taskEntry = (task: typeof tasks[number]): Entry => ({
    title: task.title, date: task.dueDate, done: task.completed,
    request: { view: 'todos', kind: 'record', id: task.id, date: task.date },
  });
  const todaySessions = sessions.map(sessionEntry);
  const todayTasks = due.map(taskEntry);
  const input: Parameters<typeof localFocus>[0] = { ...context, tone,
    sessionsToday: sessions.length, sessionsDone: todaySessions.filter(item => item.done).length,
    overdueSessions: lateSessions.length, tasksToday: due.length, tasksDone: todayTasks.filter(item => item.done).length,
    overdueTasks: lateTasks.length, highPriorityOpen: tasks.filter(task =>
      !task.completed && task.priority === 'High' && task.dueDate <= today).length,
    upcomingTasks: nextTasks.map(task => task.dueDate), upcomingTests: tests.map(test => test.date),
  };
  const total = sessions.length + due.length;
  const done = input.sessionsDone + input.tasksDone;
  const percent = total ? Math.round(done * 100 / total) : 0;
  const snapshot = JSON.stringify(input);
  const current = brief?.snapshot === snapshot ? brief : undefined;
  const overdue = lateSessions.length + lateTasks.length;
  const empty = !total && !overdue && !nextTasks.length && !tests.length;
  const error = failure?.snapshot === snapshot ? failure.reason : '';
  const localSummary = [
    total ? `${done} of ${total} complete today.` : 'Nothing due today.',
    overdue ? `${overdue} overdue.` : 'Nothing overdue.',
  ].join(' ');
  const refresh = async () => {
    setBusy(true);
    setFailure(undefined);
    try {
      const response = await schedulerAi(client, 'brief', input);
      const result = { ...response, snapshot };
      if (cache.size >= 32) cache.delete(cache.keys().next().value!);
      cache.set(cacheKey, result);
      setBrief(result);
    } catch (cause) {
      // Connection and cooldown messages already clear automatically through useAiStatus.
      if (!aiUnavailable(client)) setFailure({ snapshot, reason: (cause as Error).message });
    } finally { setBusy(false); }
  };
  const metrics = [
    ...(hasSessions ? [{ label: 'Sessions', icon: CalendarDays, count: sessions.length, complete: input.sessionsDone }] : []),
    ...(hasTasks ? [{ label: 'Tasks', icon: ListChecks, count: due.length, complete: input.tasksDone }] : []),
    { label: 'Overdue', icon: Clock3, count: overdue, complete: undefined },
  ];
  const entries = panel === 'Sessions' ? todaySessions : panel === 'Tasks' ? todayTasks : panel === 'Overdue'
    ? [...lateSessions.map(sessionEntry), ...lateTasks.map(taskEntry)].sort((a, b) => a.date.localeCompare(b.date)) : [];
  const next: Entry[] = [];
  if (nextTasks.length) next.push(taskEntry(nextTasks[0]));
  if (tests.length) {
    const test = tests[0];
    next.push({ title: test.title, date: test.date, done: false,
      request: { view: 'tests', kind: 'record', id: test.id, date: test.date, academic: test.kind !== 'review' } });
  }
  const dateLabel = (date: string) => date === today ? 'Today' : date === shiftIsoDate(today, 1) ? 'Tomorrow' : formatShortDate(date);
  return (
    <details className="group/brief" open={expanded} onToggle={event => onExpand(event.currentTarget.open)}>
      <summary className={'flex cursor-pointer list-none items-center gap-3 px-4 py-3 sm:px-5 [&::-webkit-details-marker]:hidden ' +
        (evening ? 'bg-gradient-to-r from-[#e6e3f4] to-transparent dark:from-[#38374c]'
          : 'bg-gradient-to-r from-[#f9e4b9] to-transparent dark:from-[#423924]')}>
        <Landscape evening={evening} />
        <span className="min-w-0 flex-1">
          <span className="block text-base font-extrabold tracking-tight sm:text-lg">{evening ? 'Evening Wrap' : 'Morning Brief'}</span>
          <span className="text-xs text-text-secondary">{getDayName(today)} · {formatShortDate(today)}</span>
        </span>
        {total > 0 && <span className="flex items-center gap-2" aria-label={done + ' of ' + total + ' complete today'}>
          <span className="hidden text-xs font-semibold sm:block">{done} of {total} done</span>
          <span className="relative grid size-11 place-items-center text-[11px] font-extrabold">
            <svg className="absolute inset-0 -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
              <circle cx="22" cy="22" r="19" stroke="currentColor" opacity=".12" strokeWidth="4" fill="none" />
              <circle cx="22" cy="22" r="19" pathLength="100" strokeDasharray={percent + ' 100'} strokeLinecap="round"
                className="text-success-text motion-safe:transition-all" stroke="currentColor" strokeWidth="4" fill="none" />
            </svg>{percent}%
          </span>
        </span>}
        <ChevronDown aria-hidden="true" size={18} className="shrink-0 motion-safe:transition-transform group-open/brief:rotate-180" />
      </summary>
      <div className="space-y-3 p-3 text-sm sm:p-5">
        <div className="grid grid-flow-col auto-cols-fr gap-2">
          {metrics.map(({ label, icon: Icon, count, complete }) => <button key={label} type="button"
            aria-expanded={panel === label} onClick={() => setPanel(panel === label ? '' : label)}
            className="flex min-w-0 flex-col items-start gap-1 rounded-xl border border-border-subtle bg-bg-card p-2 text-left transition-colors hover:bg-bg-elevated aria-expanded:border-current aria-expanded:bg-bg-elevated sm:flex-row sm:items-center sm:gap-2 sm:px-3">
            <Icon size={17} className={complete === undefined && count ? 'text-danger-text' : 'text-success-text'} />
            <span className="text-xs font-semibold sm:text-sm">{label}</span>
            <span className="flex w-full items-center justify-between gap-1 text-base font-bold tabular-nums sm:ml-auto sm:w-auto">
              {complete === undefined ? count : complete + '/' + count}
              <ChevronDown size={14} className={panel === label ? 'rotate-180' : ''} />
            </span>
          </button>)}
        </div>
        {panel && <div className="max-h-52 divide-y divide-border-subtle overflow-y-auto rounded-xl bg-bg-elevated px-3">
          {!entries.length && <p className="py-3">{panel === 'Overdue' ? 'You’re all caught up.' : 'No ' + panel.toLowerCase() + ' today.'}</p>}
          {entries.map(item => <button type="button" key={item.request.view + item.request.id} onClick={() => onNavigate(item.request)}
            className="flex min-h-11 w-full items-center gap-2 py-2 text-left hover:underline">
            {item.done ? <CheckCircle2 size={16} className="shrink-0 text-success-text" /> : <Circle size={16} className="shrink-0" />}
            <span className="min-w-0 flex-1 break-words">{item.title}</span>
            <span className="text-xs text-text-secondary">{dateLabel(item.date)}</span><ArrowUpRight size={15} />
          </button>)}
        </div>}
        {next.length > 0 && <div className="flex flex-wrap items-center gap-x-4">
          {next.sort((a,b) => a.date.localeCompare(b.date)).map(item => <button key={item.request.view} type="button"
            className="flex min-h-11 max-w-full items-center gap-1 text-xs hover:underline sm:text-sm" onClick={() => onNavigate(item.request)}>
            <span className="shrink-0 font-bold">{item.request.view === 'todos' ? 'Task' : workspaceLabels.review} · {dateLabel(item.date)}</span>
            <span className="truncate text-text-secondary">{item.title}</span><ArrowUpRight className="shrink-0" size={14} />
          </button>)}
        </div>}
        {(current || empty || error || message) && <p className="break-words leading-relaxed">{current?.summary ?? localSummary}</p>}
        <div className={'flex flex-wrap items-center gap-3 rounded-2xl p-3 ' + (evening ? 'bg-[#e9e6f4] dark:bg-[#38374c]' : 'bg-success-bg')}>
          <div className="min-w-0 flex-[1_1_15rem]">
            <p className="mb-1 flex items-center gap-1.5 text-xs font-bold"><Sparkles size={15} />Suggested focus</p>
            <p className="break-words">{current?.focus ?? localFocus(input)}</p>
          </div>
          {isViewAvailable('focus') && <Button size="sm" onClick={() => setActiveView('focus')}><Timer size={15} />Open timer</Button>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary" aria-live="polite">
          <span className="min-w-0 flex-1 basis-40">
            {busy ? 'Preparing your brief…' : <>
              {current ? 'AI summary' : 'Live progress · On device'}
              {!empty && (message || error) && <span className="block">{message || error}</span>}
            </>}
          </span>
          {ai.available && !empty && <Button size="sm" variant="outline" disabled={busy || !!message} onClick={refresh}>
            <RefreshCw size={14} className={busy ? 'motion-safe:animate-spin' : ''} />{error ? 'Try again' : current ? 'Refresh' : 'Generate brief'}
          </Button>}
        </div>
      </div>
    </details>
  );
}
