import { SessionEditor } from '@/components/ui/EntryEditors';
import { Pencil } from 'lucide-react';
import { FilterDropdown } from '@/components/ui/FilterDropdown';
import { DateOrderButton } from '@/components/ui/DateOrderButton';
import { MetricGrid, MetricTile } from '@/components/ui/MetricGrid';
import { QuickActions } from '@/components/ui/QuickActions';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileCheck2,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { Badge, Button, Card, Input, Modal } from '@/components/ui/Primitives';
import { SubjectSelect } from '@/components/ui/SubjectSelect';
import { addDays, formatDisplayDate, getDayName, toIsoDate } from '@/utils/dateUtils';
import { subjectKey } from '@/services/subjectCategories';
import { cn } from '@/utils/cn';
import type { TaskCompletionStatus } from '@/types/scheduler';

export interface SessionRequest {
  date: string;
  subject: string;
}

interface PlannerViewProps {
  onOpenPdfImport: () => void;
  onOpenWeeklyPlanner: () => void;
  importToast: string | null;
  sessionRequest: SessionRequest | null;
  onSessionRequestHandled: () => void;
}

interface DraftSession {
  key: string;
  subject: string;
  topic: string;
  isTest: boolean;
}

const createEmptySession = (subject = ''): DraftSession => ({
  key: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  subject,
  topic: '',
  isTest: false,
});

export function PlannerView({ onOpenPdfImport, onOpenWeeklyPlanner, importToast, sessionRequest, onSessionRequestHandled }: PlannerViewProps) {
  const {
    studentStudyDays, subjectOptions, subjectStyle, workspaceLabels, useCase, pdfEnabled,
    globalSearch,
    toggleTaskStatus,
    toggleCatchUpDone,
    addStudyDays,
    deleteStudyDay,
  } = useScheduler();

  const [sessionFilter, setSessionFilter] = useState<'all' | Exclude<TaskCompletionStatus, 'holiday'>>('all');
  const [allDates, setAllDates] = useState(false);
  const [newestFirst, setNewestFirst] = useState(false);
  const [localSearch, setLocalSearch] = useState('');
  const [selectedSubject, setSubjectFilter] = useState('');
  const [editingId, setEditingId] = useState<string>();
  const editing = studentStudyDays.find(({ id }) => id === editingId);
  const [addOpen, setAddOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(toIsoDate(new Date()));

  const [newDate, setNewDate] = useState(toIsoDate(new Date()));
  const [draftSessions, setDraftSessions] = useState<DraftSession[]>(() => [
    createEmptySession(subjectOptions[0]),
  ]);

  const subjects = ['', ...subjectOptions];
  const subjectFilter = subjectOptions.includes(selectedSubject) ? selectedSubject : '';
  const reviewEnabled = useCase !== 'personal' || pdfEnabled;

  const effectiveQuery = (localSearch || globalSearch).trim().toLowerCase();

  const filteredDays = useMemo(() => {
    return studentStudyDays.filter((item) => {
      if (subjectFilter && subjectKey(item.subject) !== subjectKey(subjectFilter)) return false;
      if (!allDates && item.date !== selectedDate) return false;

      if (effectiveQuery) {
        const hay = `${item.topic} ${item.subject || 'Uncategorized'} ${item.day} ${item.date}`.toLowerCase();
        if (!hay.includes(effectiveQuery)) return false;
      }
      return true;
    }).sort((a, b) => newestFirst ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date));
  }, [studentStudyDays, subjectFilter, selectedDate, effectiveQuery, allDates, newestFirst]);

  const sessions = filteredDays.filter(({ status }) => status !== 'holiday');
  const visibleDays = sessionFilter === 'all' ? filteredDays : sessions.filter(({ status }) => status === sessionFilter);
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
    setSelectedDate(toIsoDate(addDays(new Date(`${selectedDate}T12:00:00`), offset)));
    setAllDates(false);
  };

  const defaultSubject = subjectOptions[0] ?? '';
  const openAddModalForDate = useCallback((dateIso: string, subject = defaultSubject) => {
    setNewDate(dateIso);
    setDraftSessions([createEmptySession(subject)]);
    setAddOpen(true);
  }, [defaultSubject]);

  useEffect(() => {
    if (!sessionRequest) return;
    setSelectedDate(sessionRequest.date);
    setAllDates(false);
    openAddModalForDate(sessionRequest.date, sessionRequest.subject);
    onSessionRequestHandled();
  }, [sessionRequest, openAddModalForDate, onSessionRequestHandled]);

  const updateDraftSession = (key: string, patch: Partial<DraftSession>) => {
    setDraftSessions((prev) =>
      prev.map((s) => (s.key === key ? { ...s, ...patch } : s))
    );
  };

  const addAnotherDraftSession = () => {
    const nextSubject = subjectOptions[draftSessions.length % subjectOptions.length];
    setDraftSessions((prev) => [...prev, createEmptySession(nextSubject)]);
  };

  const removeDraftSession = (key: string) => {
    setDraftSessions((prev) => (prev.length > 1 ? prev.filter((s) => s.key !== key) : prev));
  };

  const handleAddStudyDay = (e: React.FormEvent) => {
    e.preventDefault();
    const valid = draftSessions.filter((s) => s.topic.trim());
    if (valid.length === 0) return;

    addStudyDays(
      valid.map((s) => ({
        date: newDate,
        day: getDayName(newDate),
        subject: s.subject.trim(),
        topic: s.topic.trim(),
        isTest: reviewEnabled && s.isTest,
        status: 'pending',
      }))
    );
    setDraftSessions([createEmptySession(subjectOptions[0])]);
    setAddOpen(false);
  };

  return (
    <div className="touch-controls space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#2B2D26] dark:text-text-primary">
            {useCase === 'study' ? 'Daily Study Planner' : workspaceLabels.planner}
          </h1>
          <p className="text-sm text-[#6B705C] dark:text-text-secondary mt-0.5">
            Review your schedule and mark each session as you go.
          </p>
        </div>

        <QuickActions>
          {pdfEnabled && <Button variant="primary" onClick={onOpenPdfImport}>
            <Upload className="h-4 w-4" />
            Import Schedule PDF
          </Button>}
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
        <MetricTile label="Sessions" value={sessions.length}
          onClick={() => setSessionFilter('all')} active={sessionFilter === 'all'} />
        <MetricTile label="Completed" value={complete} valueClassName="text-success-text"
          onClick={() => setSessionFilter('completed')} active={sessionFilter === 'completed'} />
        <MetricTile label="Pending" value={pending}
          onClick={() => setSessionFilter('pending')} active={sessionFilter === 'pending'} />
        <MetricTile label="Incomplete" value={sessions.length - complete - pending} valueClassName="text-danger-text"
          onClick={() => setSessionFilter('incomplete')} active={sessionFilter === 'incomplete'} />
      </MetricGrid>

      {importToast && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#CCD5AE] bg-[#E9EDC9] px-4 py-3 text-xs font-semibold text-[#2B2D26] dark:text-text-primary dark:bg-success-bg dark:border-border-subtle">
          <FileCheck2 className="h-4 w-4 text-[#3A422E] dark:text-accent-secondary" />
          {importToast}
        </div>
      )}

      {/* Day picker and lightweight filters */}
      <Card className="p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-full border border-[#E5DEC9] bg-[#FEFAE0] p-1 dark:border-border-subtle dark:bg-bg-elevated">
            <button type="button" onClick={() => moveDate(-1)} className="rounded-full p-2 text-[#6B705C] hover:bg-[#E9EDC9] dark:text-text-secondary dark:hover:bg-border-subtle" aria-label="Previous day"><ChevronLeft className="h-4 w-4" /></button>
            <input type="date" value={selectedDate} onChange={(event) => { if (event.target.value) setSelectedDate(event.target.value); setAllDates(false); }} className="bg-transparent px-2 py-1 text-xs font-bold text-[#2B2D26] focus:outline-none dark:text-text-primary" aria-label="Selected planner date" />
            <button type="button" onClick={() => moveDate(1)} className="rounded-full p-2 text-[#6B705C] hover:bg-[#E9EDC9] dark:text-text-secondary dark:hover:bg-border-subtle" aria-label="Next day"><ChevronRight className="h-4 w-4" /></button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" className="hidden md:inline-flex" variant={allDates ? 'secondary' : 'outline'}
              aria-pressed={allDates} onClick={() => setAllDates(!allDates)}>All dates</Button>
            {allDates && <DateOrderButton newestFirst={newestFirst} onToggle={() => setNewestFirst(!newestFirst)} />}
          </div>
          <div className="relative flex-1 min-w-0 basis-full sm:basis-56 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B705C] dark:text-text-secondary" />
            <Input
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder={`Filter by topic, ${workspaceLabels.category.toLowerCase()}, or date…`}
              className="pl-9 rounded-full"
            />
          </div>

        </div>

        <div className="grid gap-2 md:hidden">
          <FilterDropdown label="Dates" value={allDates ? 'all' : 'selected'}
            onChange={(value) => setAllDates(value === 'all')}
            options={[{ value: 'selected', label: 'Selected date' }, { value: 'all', label: 'All dates' }]} />
          <FilterDropdown label={workspaceLabels.category} value={subjectFilter} onChange={setSubjectFilter}
            options={subjects.map((subj) => ({ value: subj, label: subj || `All ${workspaceLabels.categories.toLowerCase()}` }))} />
          <FilterDropdown label="Status" value={sessionFilter} onChange={setSessionFilter}
            options={[
              { value: 'all', label: 'All sessions' }, { value: 'completed', label: 'Completed' },
              { value: 'pending', label: 'Pending' }, { value: 'incomplete', label: 'Incomplete' },
            ]} />
        </div>
        <div className="hidden flex-wrap md:flex items-center gap-1.5 border-t border-[#EDE6D0] dark:border-border-subtle pt-3">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B705C] dark:text-text-secondary mr-1">
            {workspaceLabels.category}
          </span>
          {subjects.map((subj) => (
            <button
              key={subj || 'All'}
              type="button"
              onClick={() => setSubjectFilter(subj)}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-semibold transition-colors',
                subjectFilter === subj
                  ? 'bg-[#D4A373] text-[#2B2D26] dark:bg-accent-secondary dark:text-bg-main'
                  : 'bg-[#F6F1DF] text-[#6B705C] hover:bg-[#E9EDC9] dark:bg-bg-elevated dark:text-text-secondary dark:hover:bg-border-subtle'
              )}
            >
              {subj || 'All'}
            </button>
          ))}
        </div>
      </Card>

      {/* Interactive Chronological Planner Table */}
      <Card className="overflow-hidden">
        <div className="min-w-0 overflow-x-auto">
          <table role="table" className="tracker-table w-full text-left text-sm">
            <thead role="rowgroup" className="bg-[#FAEDCD]/65 text-xs font-bold uppercase tracking-wider text-[#6B705C] border-b border-[#EDE6D0] dark:bg-bg-elevated dark:text-text-secondary dark:border-border-subtle">
              <tr role="row">
                <th scope="col" role="columnheader" className="px-4 py-3.5">Date</th>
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
                    {allDates || sessionFilter !== 'all' ? 'No sessions match these filters.' : `Nothing is scheduled for ${formatDisplayDate(selectedDate)}. Add a session or choose another day.`}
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
                        <div className="flex items-center gap-2">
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
                          <button
                            type="button"
                            onClick={() => openAddModalForDate(item.date)}
                            title={`Add another session on ${formatDisplayDate(item.date)}`}
                            className="rounded-full border border-[#E5DEC9] bg-white p-1 text-[#6B705C] hover:bg-[#E9EDC9] hover:text-[#2B2D26] dark:border-border-subtle dark:bg-bg-elevated dark:text-text-secondary dark:hover:bg-border-subtle dark:hover:text-text-primary transition-colors"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </td>

                      <td role="cell" data-label={workspaceLabels.category} className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={cn(
                            'inline-flex flex-wrap items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold',
                            subjStyle.bg,
                            subjStyle.text
                          )}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: subjStyle.dot }}
                          />
                          {item.subject || 'Uncategorized'}
                        </span>
                      </td>

                      <td role="cell" data-wide data-label={workspaceLabels.topic} className="px-4 py-3.5">
                        <span className="font-semibold text-[#2B2D26] dark:text-text-primary text-xs sm:text-sm">
                          {item.topic}
                        </span>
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
                        <span className={cn('ml-2 text-xs font-bold', isCompleted ? 'text-[#3A422E] dark:text-success-text' : 'text-[#9C4228] dark:text-danger-text')}>
                          {isCompleted ? 'Completed' : 'Incomplete'}
                        </span>
                        {/* Legacy holiday records remain visible but are managed in Attendance. */}
                        {isHoliday && <span className="ml-2 text-xs font-bold text-[#7D552D] dark:text-holiday-text">Holiday</span>}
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

                      <td role="cell" data-label="Action" className="px-4 py-3.5 text-right">
                        <Button size="sm" variant="ghost" aria-label={`Edit ${item.topic}`} onClick={() => setEditingId(item.id)}><Pencil size={16} /></Button>
                        <button
                          type="button"
                          onClick={() => deleteStudyDay(item.id)}
                          className="rounded-lg p-1.5 text-[#6B705C] hover:bg-[#F8E2DA] hover:text-[#9C4228] transition-colors dark:text-text-secondary"
                          aria-label="Delete scheduled session"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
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
      {/* Add Manual Study Day Modal (supports multiple entries for the same day) */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={useCase === 'study' ? 'Add Study Sessions' : 'Add Scheduled Sessions'}
        subtitle="Schedule one or more sessions for the same day."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleAddStudyDay} className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex-1 min-w-0 basis-40">
              <label className="block text-xs font-semibold text-[#2B2D26] mb-1.5 dark:text-text-primary">
                Date ({getDayName(newDate)})
              </label>
              <Input
                type="date"
                required
                aria-label="Session date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
              />
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addAnotherDraftSession}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Another for Same Day
            </Button>
          </div>

          <div className="space-y-3 max-h-[48vh] overflow-y-auto pr-1">
            {draftSessions.map((session, idx) => (
              <div
                key={session.key}
                className="rounded-2xl border border-[#E5DEC9] bg-white p-3.5 space-y-3 dark:bg-bg-elevated dark:border-border-subtle"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B705C] dark:text-text-secondary">
                    Session #{idx + 1}
                  </span>
                  {draftSessions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeDraftSession(session.key)}
                      className="rounded-lg p-1 text-[#9C4228] hover:bg-[#F8E2DA] dark:text-danger-text"
                      aria-label="Remove session"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#2B2D26] mb-1 dark:text-text-primary">
                      {workspaceLabels.category}
                    </label>
                    <SubjectSelect
                      value={session.subject}
                      onChange={(subject) =>
                        updateDraftSession(session.key, { subject })
                      }
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#2B2D26] mb-1 dark:text-text-primary">
                      {workspaceLabels.topic}
                    </label>
                    <Input
                      required
                      value={session.topic}
                      onChange={(e) =>
                        updateDraftSession(session.key, { topic: e.target.value })
                      }
                      aria-label={workspaceLabels.topic}
                      placeholder={useCase === 'study' ? 'e.g., Similar triangles' : 'What will you work on?'}
                    />
                  </div>
                </div>

                {reviewEnabled && <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={session.isTest}
                    onChange={(e) =>
                      updateDraftSession(session.key, { isTest: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#3A422E]"
                  />
                  <span className="text-xs font-semibold text-[#2B2D26] dark:text-text-primary">
                    {useCase === 'study' ? 'Mark as a test day and sync to Test Tracker' : `Add to ${workspaceLabels.tracker}`}
                  </span>
                </label>}
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">
              <Plus className="h-4 w-4" />
              Save {draftSessions.length}{' '}
              {draftSessions.length === 1 ? 'Session' : 'Sessions'} to Planner
            </Button>
          </div>
        </form>
      </Modal>

    </div>
  );
}
