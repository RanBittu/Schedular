import { chapterTitle } from '@/services/syllabus';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { BookOpen, CalendarDays, Clock3, Layers, Lock, ShieldAlert, Tag, Trash2, Trophy } from 'lucide-react';
import { Badge, Button, Modal, Select } from '@/components/ui/Primitives';
import { creditedSessionSeconds, formatElapsed, sessionSeconds } from '@/services/focusTime';
import { useScheduler } from '@/store/SchedulerContext';
import { toIsoDate } from '@/utils/dateUtils';

type LogFilter = 'All' | 'Today' | 'By Subject';
const filters: LogFilter[] = ['All', 'Today', 'By Subject'];
const timestamp = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const subjectLabel = (subject: string) => subject || 'Uncategorized';

export function FocusLog({ onClose, sessionId }: { onClose: () => void; sessionId?: string }) {
  const selectedRow = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const row = selectedRow.current;
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: 'nearest' });
  }, [sessionId]);
  const { categories, today, studentFocusSessions, deleteFocusSession, workspaceLabels, syllabus, revisionPlans, revisionItems } = useScheduler();
  const [filter, setFilter] = useState<LogFilter>('All');
  const [subject, setSubject] = useState<string>();
  const [pending, setPending] = useState<string>();
  const todaySessions = studentFocusSessions.filter(({ completedAt }) => toIsoDate(new Date(completedAt)) === today);
  const todayCompletedSessions = todaySessions.filter((session) => !session.interrupted);
  const subjects = [...new Set(studentFocusSessions.map((session) => session.subject))].sort();
  const todayTotals = new Map<string, number>();
  for (const session of todayCompletedSessions) {
    todayTotals.set(session.subject, (todayTotals.get(session.subject) ?? 0) + creditedSessionSeconds(session));
  }
  const top = [...todayTotals].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const metrics = [
    { icon: Clock3, label: 'Logged today', value: formatElapsed(todayCompletedSessions.reduce((sum, session) => sum + creditedSessionSeconds(session), 0)) },
    { icon: Layers, label: 'Sessions today', value: todayCompletedSessions.length },
    { icon: Trophy, wide: true, label: 'Top ' + workspaceLabels.category.toLowerCase() + ' today', value: top ? subjectLabel(top[0]) : '—' },
  ];
  const selected = subject !== undefined && subjects.includes(subject) ? subject : subjects[0];
  const sessions = (filter === 'Today' ? todaySessions : filter === 'By Subject'
    ? studentFocusSessions.filter((session) => session.subject === selected) : studentFocusSessions)
    .slice().sort((a, b) => b.completedAt.localeCompare(a.completedAt));

  const locked = sessions.filter(session => session.focusLockMode);
  const clean = locked.filter(session => !session.interrupted && !session.distractionCount);
  const interrupted = locked.filter(session => session.interrupted);
  const tags = new Map<string, number>();
  for (const session of interrupted) {
    for (const tag of session.avoidedDistractions ?? []) tags.set(tag, (tags.get(tag) ?? 0) + 1);
  }
  const frequent = [...tags].sort((a, b) => b[1] - a[1])[0];

  return <Modal open title="Study Log" subtitle="Focus Timer and Stopwatch sessions" maxWidthClass="max-w-2xl" onClose={onClose}>
    <dl className="grid grid-cols-2 gap-2 min-[420px]:grid-cols-3">
      {metrics.map(({ icon: Icon, label, value, wide }) => <div key={label}
        className={`min-w-0 rounded-xl border border-border-subtle bg-bg-card p-3 ${wide ? 'col-span-2 min-[420px]:col-span-1' : ''}`}>
        <dt className="flex items-center gap-1.5 text-xs font-semibold text-text-secondary"><Icon size={15} className="shrink-0 text-holiday-text" aria-hidden="true" />{label}</dt>
        <dd className="mt-1 break-words text-base font-extrabold tabular-nums">{value}</dd>
      </div>)}
    </dl>
    <div className="my-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter sessions">
      {filters.map((item) => <Button key={item} variant={item === filter ? 'secondary' : 'outline'} size="sm"
        aria-pressed={item === filter} onClick={() => { setFilter(item); setPending(undefined); }}>{item}</Button>)}
      {filter === 'By Subject' && subjects.length > 0 && <Select aria-label={'Filter by ' + workspaceLabels.category.toLowerCase()}
        className="max-w-full sm:w-auto" value={selected} onChange={(event) => { setSubject(event.target.value); setPending(undefined); }}>
        {subjects.map((item) => <option key={item} value={item}>{subjectLabel(item)}</option>)}
      </Select>}
    </div>
    {!!locked.length && <p className="mb-3 break-words rounded-xl bg-bg-elevated p-3 text-sm">
      <strong>Focus Lock</strong> · {clean.length} clean ({formatElapsed(clean.reduce((sum, s) => sum + sessionSeconds(s), 0))})
      {' · '}{locked.length - clean.length - interrupted.length} with switches · {interrupted.length} interrupted
      {frequent && <span className="block text-xs">Most pledged on interrupted sessions · {frequent[0]} ({frequent[1]})</span>}
    </p>}
    {sessions.length === 0 ? <div className="grid justify-items-center gap-2 rounded-2xl border border-dashed border-border-subtle bg-bg-card p-6 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-success-bg text-success-text"><BookOpen size={23} aria-hidden="true" /></span>
      <h4 className="font-bold">{studentFocusSessions.length ? 'No matching sessions' : 'Your log is ready'}</h4>
      <p className="text-sm text-text-secondary">{studentFocusSessions.length ? 'Choose another filter to see more sessions.' : 'Finish a countdown or save time when you reset the Stopwatch.'}</p>
    </div> : <ul className="space-y-2">
      {sessions.map((session) => {
        const date = new Date(session.completedAt);
        const chapter = syllabus.chapters.find(({ id }) => id === session.syllabusChapterId);
        const plan = revisionPlans.find(({ id }) => id === session.revisionLink?.planId);
        const revisionChapter = plan && revisionItems.find(({ id, planId }) => planId === plan.id && id === session.revisionLink?.chapterId);
        const color = categories.find(({ name }) => name === session.subject)?.color ?? 'var(--accent-primary)';
        return <li key={session.id} ref={session.id === sessionId ? selectedRow : undefined}
          tabIndex={session.id === sessionId ? -1 : undefined}
          className="rounded-2xl border border-border-subtle bg-bg-card p-3 focus:border-accent-primary sm:px-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="focus-log-subject inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold [overflow-wrap:anywhere]"
                  style={{ '--subject-color': color } as CSSProperties}>
                  <Tag size={13} className="shrink-0" aria-hidden="true" />{subjectLabel(session.subject)}
                </span>
                {session.interrupted ? (
                  <Badge tone="terracotta">
                    <ShieldAlert size={12} aria-hidden="true" />
                    Interrupted
                    {session.awaySeconds ? ` · left ${session.awaySeconds}s`
                      : session.distractionCount ? ` · ${session.distractionCount} ${session.distractionCount === 1 ? 'switch' : 'switches'}` : ''}
                  </Badge>
                ) : session.focusLockMode ? (
                  <Badge tone={(session.distractionCount ?? 0) > 0 ? 'bronze' : 'sage'}>
                    <Lock size={12} aria-hidden="true" />
                    {session.focusLockMode === 'strict' ? 'Strict Lock' : 'Focus Lock'} · {session.distractionCount ?? 0} {(session.distractionCount ?? 0) === 1 ? 'switch' : 'switches'}
                    {(session.awaySeconds ?? 0) > 0 ? ` · ${session.awaySeconds}s away` : ''}
                  </Badge>
                ) : null}
              </div>
              {chapter && <p className="mt-1 break-words text-xs font-semibold">{chapterTitle(chapter)}</p>}
              {plan && <p className="mt-1 break-words text-xs font-semibold">{plan.name}{revisionChapter && ' · ' + revisionChapter.title}</p>}
              {!!session.avoidedDistractions?.length && (
                <p className="mt-1 break-words text-xs text-text-secondary">
                  Pledged to avoid{' '}
                  {session.avoidedDistractions.join(', ')}
                </p>
              )}
              {session.note && <p className="mt-1 break-words text-sm text-text-secondary">{session.note}</p>}
              <time className="mt-2 flex items-center gap-1.5 text-xs text-text-secondary" dateTime={session.completedAt}>
                <CalendarDays size={13} className="shrink-0" aria-hidden="true" />{Number.isNaN(+date) ? 'Date unavailable' : timestamp.format(date)}
              </time>
            </div>
            <div className="text-right">
              <p className={`text-base font-extrabold tabular-nums ${session.interrupted ? 'text-text-secondary' : ''}`}>{formatElapsed(sessionSeconds(session))}</p>
              <p className="text-xs text-text-secondary">{session.mode === 'stopwatch' ? 'Stopwatch' : 'Focus Timer'}</p>
              {session.interrupted && <p className="text-[11px] font-semibold text-danger-text">No completion credit</p>}
            </div>
            {pending !== session.id && <Button className="col-start-2 justify-self-end sm:col-start-auto" variant="ghost" size="sm"
              aria-label={'Delete ' + subjectLabel(session.subject) + ' session'} onClick={() => setPending(session.id)}><Trash2 size={15} /></Button>}
          </div>
          {pending === session.id && <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border-subtle pt-2">
            <p className="mr-auto text-sm font-semibold">Delete this session?</p>
            <Button size="sm" variant="outline" onClick={() => setPending(undefined)}>Cancel</Button>
            <Button size="sm" variant="danger" onClick={() => { deleteFocusSession(session.id); setPending(undefined); }}>Delete session</Button>
          </div>}
        </li>;
      })}
    </ul>}
  </Modal>;
}
