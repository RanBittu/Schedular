import { AiAddButton } from '@/components/ai/AiDrafts';
import { AddSessionsModal } from './AddSessionsModal';
import { openSearchSection, useSearchRequest } from '@/components/layout/searchNavigation';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { SessionEditor } from '@/components/ui/EntryEditors';
import { CalendarArrowDown, Pencil } from 'lucide-react';
import { FilterDropdown } from '@/components/ui/FilterDropdown';
import { FilterBar, FilterDate, FilterSearch } from '@/components/ui/FilterBar';
import { DateOrderButton } from '@/components/ui/DateOrderButton';
import { MetricGrid, MetricTile } from '@/components/ui/MetricGrid';
import { QuickActions } from '@/components/ui/QuickActions';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  CalendarDays,
  Clock,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { Badge, Button, Card, SubjectBadge } from '@/components/ui/Primitives';
import { formatDisplayDate, getWeekDates, shiftIsoDate } from '@/utils/dateUtils';
import { subjectKey } from '@/services/subjectCategories';
import { compareStudyDays } from '@/services/timetablePlanner';
import { cn } from '@/utils/cn';
import type { TaskCompletionStatus } from '@/types/scheduler';

export interface SessionRequest {
  date: string;
  subject: string;
}

interface PlannerViewProps {
  onOpenWeeklyPlanner: () => void;
  sessionRequest: SessionRequest | null;
  onSessionRequestHandled: () => void;
}

export function PlannerView({ onOpenWeeklyPlanner, sessionRequest, onSessionRequestHandled }: PlannerViewProps) {
  const {
    studyDaysForDates, subjectOptions, subjectStyle, workspaceLabels, useCase, hasAcademicTracking, today,
    toggleTaskStatus,
    toggleCatchUpDone,
    moveStudyDays,
    deleteStudyDay,
  } = useScheduler();

  const [sessionFilter, setSessionFilter] = useState<'all' | Exclude<TaskCompletionStatus, 'holiday'>>('all');
  const [allDates, setAllDates] = useState(false);
  const [newestFirst, setNewestFirst] = useState(false);
  const [localSearch, setLocalSearch] = useState('');
  const [selectedSubject, setSubjectFilter] = useState('');
  const [editingId, setEditingId] = useState<string>();
  const [addOpen, setAddOpen] = useState<SessionRequest | null>(null);
  const [dateSelection, setSelectedDate] = useState('');
  const selectedDate = dateSelection || today;
  const studentStudyDays = useMemo(() => {
    const dates = allDates ? getWeekDates(new Date(`${selectedDate}T12:00:00`)) : [selectedDate];
    return studyDaysForDates(dates);
  }, [studyDaysForDates, allDates, selectedDate]);
  const editing = studentStudyDays.find(({ id }) => id === editingId);

  const subjects = [...new Set(['', ...subjectOptions, ...studentStudyDays
    .filter((day) => day.timetable && (allDates || day.date === selectedDate)).map((day) => day.subject)])];
  const subjectFilter = subjects.includes(selectedSubject) ? selectedSubject : '';
  const reviewEnabled = useCase !== 'personal' || hasAcademicTracking;
  const dateOrderButton = <DateOrderButton newestFirst={newestFirst} onToggle={() => setNewestFirst((current) => !current)} />;

  const effectiveQuery = localSearch.trim().toLowerCase();

  const filteredDays = useMemo(() => {
    return studentStudyDays.filter((item) => {
      if (subjectFilter && subjectKey(item.subject) !== subjectKey(subjectFilter)) return false;
      if (!allDates && item.date !== selectedDate) return false;

      if (effectiveQuery) {
        const hay = `${item.topic} ${item.subject || 'Uncategorized'} ${item.day} ${item.date} ${item.timetable?.start ?? ''} ${item.timetable?.end ?? ''}`.toLowerCase();
        if (!hay.includes(effectiveQuery)) return false;
      }
      return true;
    }).sort((a, b) => compareStudyDays(a, b, newestFirst));
  }, [studentStudyDays, subjectFilter, selectedDate, effectiveQuery, allDates, newestFirst]);

  const sessions = filteredDays.filter(({ status }) => status !== 'holiday');
  const visibleDays = sessionFilter === 'all' ? filteredDays : sessions.filter(({ status }) => status === sessionFilter);
  const movable = visibleDays.filter(({ status }) => status !== 'completed' && status !== 'holiday');
  const complete = sessions.filter(({ status }) => status === 'completed').length;
  const pending = sessions.filter(({ status }) => status === 'pending').length;

  const dateCounts = useMemo(() => {
    const counts = new Map<string, number>();
    studentStudyDays.forEach((d) => {
      counts.set(d.date, (counts.get(d.date) ?? 0) + 1);
    });
    return counts;
  }, [studentStudyDays]);

  const moveDate = (offset: number) => {
    setSelectedDate(shiftIsoDate(selectedDate, offset));
    setAllDates(false);
  };

  const defaultSubject = subjectOptions[0] ?? '';
  const openAddModalForDate = useCallback((dateIso: string, subject = defaultSubject) => {
    setAddOpen({ date: dateIso, subject });
  }, [defaultSubject]);

  useEffect(() => {
    if (!sessionRequest) return;
    setSelectedDate(sessionRequest.date);
    setAllDates(false);
    openAddModalForDate(sessionRequest.date, sessionRequest.subject);
    onSessionRequestHandled();
  }, [sessionRequest, openAddModalForDate, onSessionRequestHandled]);

  useSearchRequest('planner', (request) => {
    if (request.kind === 'add') openAddModalForDate(selectedDate);
    if (request.kind === 'record' || request.kind === 'date') {
      setSelectedDate(request.date);
      setAllDates(false);
      setLocalSearch('');
      setSubjectFilter('');
      setSessionFilter('all');
      setEditingId(request.kind === 'record' ? request.id : undefined);
      if (request.kind === 'date') openSearchSection('daily-planner');
    }
  });

  return (
    <div id="daily-planner" tabIndex={-1} className="touch-controls space-y-5">
      {/* Page Header */}
      <div className="flex items-start justify-between gap-3 md:flex-wrap md:items-center md:gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#2B2D26] dark:text-text-primary">
            {useCase === 'study' ? 'Daily Study Planner' : workspaceLabels.planner}
          </h1>
          <p className="text-sm text-[#6B705C] dark:text-text-secondary mt-0.5">
            Review your schedule and mark each session as you go.
          </p>
        </div>

        <QuickActions>
          <AiAddButton dump />
          <Button variant="secondary" onClick={onOpenWeeklyPlanner}>
            Weekly Planner
          </Button>
          <Button variant="outline" onClick={() => openAddModalForDate(selectedDate)}>
            <Plus className="h-4 w-4" />
            {useCase === 'study' ? 'Add Study Day' : 'Add Session'}
          </Button>
        </QuickActions>
      </div>

      <MetricGrid>
        <MetricTile label="Sessions" value={sessions.length} icon={CalendarDays} />
        <MetricTile label="Completed" value={complete} icon={CheckCircle2} tone="success" />
        <MetricTile label="Pending" value={pending} icon={Clock} tone="attention" />
        <MetricTile label="Incomplete" value={sessions.length - complete - pending} icon={RotateCcw} tone="danger" />
      </MetricGrid>

      <FilterBar>
        <FilterDate value={selectedDate} onShift={moveDate} onChange={(value) => {
          if (value) setSelectedDate(value);
          setAllDates(false);
        }} />
        <FilterSearch value={localSearch} onChange={setLocalSearch}
          placeholder={`Topic, ${workspaceLabels.category.toLowerCase()}, or date`} />
        <FilterDropdown className="flex-[1_1_9rem]" label={workspaceLabels.category} value={subjectFilter} onChange={setSubjectFilter}
          options={subjects.map((subj) => ({ value: subj, label: subj || `All ${workspaceLabels.categories.toLowerCase()}` }))} />
        <FilterDropdown className="flex-[1_1_9rem]" label="Status" value={sessionFilter} onChange={setSessionFilter}
          options={[
            { value: 'all', label: 'All sessions' }, { value: 'completed', label: 'Completed' },
            { value: 'pending', label: 'Pending' }, { value: 'incomplete', label: 'Incomplete' },
          ]} />
        <Button type="button" className="ml-auto shrink-0 rounded-xl" variant={allDates ? 'primary' : 'outline'}
          aria-pressed={allDates} onClick={() => setAllDates((current) => !current)}>
          <CalendarDays size={16} aria-hidden="true" /> All dates
        </Button>
      </FilterBar>

      {/* Interactive Chronological Planner Table */}
      <Card className="tracker-panel min-w-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-border-subtle px-4 py-3 sm:px-5">
          <SectionHeading title="Schedule" icon={CalendarDays}
            detail={`${visibleDays.length} ${visibleDays.length === 1 ? 'entry' : 'entries'} shown${allDates && visibleDays.some((item) => item.timetable) ? ' · Recurring slots shown for the selected week' : ''}`} />
          {movable.length > 1 && <Button type="button" size="sm" variant="outline" className="max-w-full rounded-xl text-left"
            onClick={() => moveStudyDays(movable.map(({ id }) => id))}>
            <CalendarArrowDown size={16} className="shrink-0" aria-hidden="true" />
            <span>Move {movable.length} <span className="max-sm:sr-only">sessions </span>+1 day</span>
          </Button>}
        </div>
        {allDates && (
          <div className="tracker-sort-mobile border-b border-[#EDE6D0] bg-[#FAEDCD]/65 text-xs font-bold text-[#6B705C] dark:border-border-subtle dark:bg-bg-elevated dark:text-text-secondary">
            {dateOrderButton}
          </div>
        )}
        <div className="min-w-0 overflow-x-auto">
          <table role="table" className="tracker-table w-full text-left text-sm">
            <thead role="rowgroup" className="bg-[#FAEDCD]/65 text-xs font-bold uppercase tracking-wider text-[#6B705C] border-b border-[#EDE6D0] dark:bg-bg-elevated dark:text-text-secondary dark:border-border-subtle">
              <tr role="row">
                <th scope="col" role="columnheader"
                  aria-sort={allDates ? (newestFirst ? 'descending' : 'ascending') : undefined}
                  className={allDates ? 'p-0' : 'px-4 py-3.5'}>
                  {allDates ? (
                    <>
                      <span className="sr-only tracker-sort-mobile">Date &amp; Day</span>
                      <div className="tracker-sort-column">{dateOrderButton}</div>
                    </>
                  ) : 'Date & Day'}
                </th>
                <th scope="col" role="columnheader" className="px-4 py-3.5">{workspaceLabels.category}</th>
                <th scope="col" role="columnheader" className="px-4 py-3.5">{workspaceLabels.topic}</th>
                {reviewEnabled && <th scope="col" role="columnheader" className="px-4 py-3.5">{workspaceLabels.review}</th>}
                <th scope="col" role="columnheader" className="px-4 py-3.5">Completion</th>
                <th scope="col" role="columnheader" className="px-4 py-3.5">Status / Catch-Up</th>
                <th scope="col" role="columnheader" className="px-4 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody role="rowgroup" className="divide-y divide-[#EDE6D0] dark:divide-border-subtle">
              {visibleDays.length === 0 ? (
                <tr role="row">
                  <td role="cell" colSpan={reviewEnabled ? 7 : 6} className="px-6 py-12 text-center text-sm text-[#6B705C] dark:text-text-secondary">
                    {localSearch || subjectFilter || sessionFilter !== 'all' ? <>No sessions match these filters.
                      <Button type="button" variant="outline" size="sm" className="mx-auto mt-2 flex"
                        onClick={() => { setLocalSearch(''); setSubjectFilter(''); setSessionFilter('all'); }}>Clear filters</Button>
                    </> : allDates ? 'No sessions yet. Add a session to start planning.' : `Nothing is scheduled for ${formatDisplayDate(selectedDate)}. Add a session or choose another day.`}
                  </td>
                </tr>
              ) : (
                visibleDays.map((item) => {
                  const subjStyle = subjectStyle(item.subject);
                  const isCompleted = item.status === 'completed';
                  const isIncomplete = item.status === 'incomplete';
                  const isHoliday = item.status === 'holiday';

                  return (
                    <tr role="row"
                      key={item.id}
                      className={cn(
                        'transition-colors',
                        isCompleted &&
                          'bg-[#E9EDC9]/45 hover:bg-[#E9EDC9]/65 dark:bg-success-bg/65 dark:hover:bg-success-bg',
                        isIncomplete &&
                          'bg-[#F8E2DA]/45 hover:bg-[#F8E2DA]/65 dark:bg-danger-bg/65 dark:hover:bg-danger-bg',
                        isHoliday &&
                          'bg-[#FAEDCD]/55 hover:bg-[#FAEDCD]/75 dark:bg-holiday-bg/65 dark:hover:bg-holiday-bg',
                        !isCompleted &&
                          !isIncomplete &&
                          !isHoliday &&
                          'bg-white hover:bg-[#FEFAE0]/60 dark:bg-bg-card dark:hover:bg-bg-elevated'
                      )}
                    >
                      <td role="cell" data-label="Selected day" className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                          <div>
                            <p className="text-xs font-bold text-[#2B2D26] dark:text-text-primary">
                              {formatDisplayDate(item.date)}
                            </p>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] text-[#6B705C] dark:text-text-secondary">
                                {item.day}
                              </span>
                              {(dateCounts.get(item.date) ?? 0) > 1 && (
                                <span className="rounded-full bg-[#FAEDCD] dark:bg-holiday-bg px-1.5 py-0.2 text-[10px] font-bold text-[#7D552D] dark:text-holiday-text">
                                  {dateCounts.get(item.date)} items
                                </span>
                              )}
                            </div>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="rounded-xl px-2.5"
                            onClick={() => openAddModalForDate(item.date)}
                            aria-label={`Add session on ${formatDisplayDate(item.date)}`}
                            title={`Add another session on ${formatDisplayDate(item.date)}`}
                          >
                            <Plus size={16} aria-hidden="true" />
                            <span className="planner-inline-add-label">Add session</span>
                          </Button>
                        </div>
                      </td>

                      <td role="cell" data-label={workspaceLabels.category} className="px-4 py-3.5 whitespace-nowrap">
                        <SubjectBadge subject={item.subject} badgeStyle={subjStyle} className="flex-wrap" />
                      </td>

                      <td role="cell" data-wide data-label={workspaceLabels.topic} className="px-4 py-3.5">
                        <span className="font-semibold text-[#2B2D26] dark:text-text-primary text-xs sm:text-sm">
                          {item.topic}
                        </span>
                        {item.timetable && <p className="mt-0.5 text-xs tabular-nums text-text-secondary">
                          {item.timetable.start}–{item.timetable.end} · Timetable
                        </p>}
                      </td>

                      {reviewEnabled && <td role="cell" data-label={workspaceLabels.review} className="px-4 py-3.5 text-xs font-bold text-[#2B2D26] dark:text-text-primary">
                        {item.isTest ? 'Yes' : 'No'}
                      </td>}

                      {/* Single completed/incomplete switch */}
                      <td role="cell" data-label="Completion" className="px-4 py-3.5 whitespace-nowrap">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isCompleted}
                          aria-label={`Mark ${item.topic} ${isCompleted ? 'incomplete' : 'completed'}`}
                          onClick={() => toggleTaskStatus(item.id, isCompleted ? 'incomplete' : 'completed')}
                          className={cn('relative inline-flex h-7 w-14 items-center rounded-full transition-colors', isCompleted ? 'bg-[#3A422E] dark:bg-success-text' : 'bg-[#C86D51] dark:bg-danger-text')}
                        >
                          <span className={cn('inline-flex h-5 w-5 items-center justify-center rounded-full bg-white text-[10px] font-bold shadow transition-transform dark:bg-bg-elevated', isCompleted ? 'translate-x-8 text-[#3A422E] dark:text-accent-secondary' : 'translate-x-1 text-[#9C4228] dark:text-danger-text')}>
                            {isCompleted ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                          </span>
                        </button>
                        {/* Legacy holiday records remain visible but are managed in Attendance. */}
                        <span className={cn('ml-2 text-xs font-bold', isCompleted ? 'text-[#3A422E] dark:text-success-text' : isHoliday ? 'text-[#7D552D] dark:text-holiday-text' : isIncomplete ? 'text-[#9C4228] dark:text-danger-text' : 'text-text-secondary')}>
                          {isCompleted ? 'Completed' : isHoliday ? 'Holiday' : isIncomplete ? 'Incomplete' : 'Pending'}
                        </span>
                      </td>

                      <td role="cell" data-label="Status / catch-up" className="px-4 py-3.5 whitespace-nowrap">
                        {isCompleted && (
                          <Badge tone="sage">
                            <CheckCircle2 className="h-3 w-3" />
                            Completed
                          </Badge>
                        )}
                        {isIncomplete && (
                          <button
                            type="button"
                            onClick={() => toggleCatchUpDone(item.id)}
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold transition-colors',
                              item.catchUpCompleted
                                ? 'bg-[#E9EDC9] text-[#3A422E] dark:text-accent-secondary dark:bg-success-bg'
                                : 'bg-[#F8E2DA] text-[#9C4228] hover:bg-[#F1CCC0] dark:text-danger-text dark:bg-danger-bg dark:hover:bg-bg-elevated'
                            )}
                          >
                            <RotateCcw className="h-3 w-3" />
                            {item.catchUpCompleted ? 'Caught Up' : 'In Catch-Up Queue'}
                          </button>
                        )}
                        {isHoliday && <Badge tone="bronze">Holiday — managed from Attendance</Badge>}
                        {!isCompleted && !isIncomplete && !isHoliday && (
                          <Badge tone="neutral">
                            <Clock className="h-3 w-3" />
                            Scheduled
                          </Badge>
                        )}
                      </td>

                      <td role="cell" data-wide className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex flex-wrap items-center gap-1">
                          {!isCompleted && !isHoliday && <Button size="sm" variant="outline"
                            aria-label={`Move to tomorrow: ${item.topic}`} title="Move to tomorrow (+1 day)"
                            onClick={() => moveStudyDays([item.id])}><CalendarArrowDown size={16} /></Button>}
                          <Button size="sm" variant="outline" aria-label={`Edit ${item.topic}`} onClick={() => setEditingId(item.id)}><Pencil size={16} /> Edit</Button>
                          <button
                            type="button"
                            onClick={() => deleteStudyDay(item.id)}
                            className="rounded-lg p-1.5 text-[#6B705C] hover:bg-[#F8E2DA] hover:text-[#9C4228] transition-colors dark:text-text-secondary"
                            aria-label={item.timetable ? 'Skip timetable session for this date' : 'Delete scheduled session'}
                            title={item.timetable ? 'Skip this occurrence' : undefined}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {editing && <SessionEditor key={editing.id} item={editing} onClose={() => setEditingId(undefined)} />}
      {addOpen && <AddSessionsModal date={addOpen.date} subject={addOpen.subject} onClose={() => setAddOpen(null)} />}

    </div>
  );
}
