import { FilterDropdown } from '@/components/ui/FilterDropdown';
import { MetricGrid, MetricTile } from '@/components/ui/MetricGrid';
import { QuickActions } from '@/components/ui/QuickActions';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Clock,
  Palmtree,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { AttendanceStatus } from '@/types/scheduler';
import { Badge, Button, Card, Input, Modal, Select } from '@/components/ui/Primitives';
import { formatDisplayDate, getDayName, toIsoDate } from '@/utils/dateUtils';
import { cn } from '@/utils/cn';

type AttendanceFilter = 'all' | 'present' | 'absent' | 'holiday' | 'unmarked';

export function AttendanceView() {
  const {
    activeStudent,
    studentAttendance, useCase, workspaceLabels,
    studentStudyDays,
    globalSearch,
    setAttendance,
    attendanceFilter,
  } = useScheduler();

  const [newestFirst, setNewestFirst] = useState(false);
  const [localSearch, setLocalSearch] = useState('');
  const statusOptions = [
    { value: 'all', label: 'All Dates' },
    { value: 'present', label: workspaceLabels.present },
    { value: 'absent', label: workspaceLabels.absent },
    { value: 'holiday', label: 'Holiday' },
    { value: 'unmarked', label: 'Unmarked' },
  ] as const;
  const [statusFilter, setStatusFilter] = useState<AttendanceFilter>('all');
  const [quickDate, setQuickDate] = useState(toIsoDate(new Date()));
  const [quickNote, setQuickNote] = useState('');
  const [editing, setEditing] = useState<{ date: string; status: AttendanceStatus; notes: string }>();

  // Dashboard navigation can hand off a specific attendance view. Manual navigation
  // resets the shared intent to "all", so a previous card click never leaks forward.
  useEffect(() => {
    setStatusFilter(attendanceFilter);
  }, [attendanceFilter]);

  const effectiveQuery = (localSearch || globalSearch).trim().toLowerCase();

  // Merge all dates from attendanceRecords and studyDays so every scheduled date can be marked
  const mergedRows = useMemo(() => {
    const attByDate = new Map(studentAttendance.map((r) => [r.date, r]));
    const studyByDate = new Map<string, { count: number; subjects: string[] }>();

    studentStudyDays.forEach((d) => {
      const entry = studyByDate.get(d.date) ?? { count: 0, subjects: [] };
      entry.count += 1;
      if (!entry.subjects.includes(d.subject)) {
        entry.subjects.push(d.subject);
      }
      studyByDate.set(d.date, entry);
    });

    const allDates = new Set<string>([
      ...attByDate.keys(),
      ...studyByDate.keys(),
    ]);

    return Array.from(allDates)
      .map((date) => {
        const record = attByDate.get(date);
        const study = studyByDate.get(date);
        return {
          date,
          day: getDayName(date),
          status: record?.status ?? null,
          notes: record?.notes ?? '',
          sessionCount: study?.count ?? 0,
          subjects: study?.subjects ?? [],
        };
      });
  }, [studentAttendance, studentStudyDays]);

  const stats = useMemo(() => {
    const present = studentAttendance.filter((a) => a.status === 'present').length;
    const absent = studentAttendance.filter((a) => a.status === 'absent').length;
    const holiday = studentAttendance.filter((a) => a.status === 'holiday').length;
    const workingDays = present + absent;
    const rate = workingDays > 0 ? Math.round((present / workingDays) * 100) : 0;
    return { present, absent, holiday, workingDays, rate };
  }, [studentAttendance]);

  const filteredRows = useMemo(() => {
    return mergedRows.filter((row) => {
      if (statusFilter === 'present' && row.status !== 'present') return false;
      if (statusFilter === 'absent' && row.status !== 'absent') return false;
      if (statusFilter === 'holiday' && row.status !== 'holiday') return false;
      if (statusFilter === 'unmarked' && row.status !== null) return false;

      if (effectiveQuery) {
        const hay = `${row.date} ${row.day} ${row.notes} ${row.subjects.join(' ')}`.toLowerCase();
        if (!hay.includes(effectiveQuery)) return false;
      }
      return true;
    }).sort((a, b) => newestFirst ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date));
  }, [mergedRows, statusFilter, effectiveQuery, newestFirst]);

  const handleQuickMark = (status: AttendanceStatus) => {
    if (!quickDate) return;
    setAttendance(quickDate, status, quickNote.trim() || undefined);
    setQuickNote('');
  };

  const SortDirectionIcon = newestFirst ? ArrowDown : ArrowUp;
  const dateSortButton = (
    <button
      type="button"
      onClick={() => setNewestFirst((current) => !current)}
      title={newestFirst ? 'Sort oldest first' : 'Sort newest first'}
      className="flex w-full items-center gap-1.5 px-4 py-3.5 text-left uppercase tracking-wider hover:text-[#2B2D26] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 dark:hover:text-text-primary"
    >
      Date & Day
      <SortDirectionIcon size={14} aria-hidden="true" />
      <span className="sr-only">{newestFirst ? ' (newest first)' : ' (oldest first)'}</span>
    </button>
  );

  return (
    <div className="touch-controls space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#2B2D26] dark:text-text-primary">
            {workspaceLabels.attendance}
          </h1>
          <p className="text-sm text-[#6B705C] dark:text-text-secondary mt-0.5">
            {useCase === 'study' ? 'Track attendance for ' : 'Track daily check-ins for '}
            <span className="font-semibold text-[#2B2D26] dark:text-text-primary">
              {activeStudent.name}
            </span>
            .
          </p>
        </div>

        <QuickActions>
          <Button
            variant="primary"
            onClick={() => setAttendance(toIsoDate(new Date()), 'present')}
          >
            <CheckCircle2 className="h-4 w-4" />
            {useCase === 'study' ? 'Mark Today Present' : 'Check in Today'}
          </Button>
        </QuickActions>
      </div>

      <MetricGrid>
        <MetricTile label={useCase === 'study' ? 'Attendance Rate' : 'Check-in Rate'} value={`${stats.rate}%`}
          detail={useCase === 'study' ? `Target ${activeStudent.targetAttendance}%` : `${stats.workingDays} marked days`}
          onClick={() => setStatusFilter('all')} active={statusFilter === 'all'}
          className="bg-gradient-to-br from-[#3A422E] to-[#596344] text-[#FEFAE0] dark:from-success-bg dark:to-[#36442E]" />
        <MetricTile label={useCase === 'study' ? 'Days Present' : 'Days Checked In'} value={stats.present}
          onClick={() => setStatusFilter('present')} active={statusFilter === 'present'} valueClassName="text-success-text" />
        <MetricTile label={useCase === 'study' ? 'Days Absent' : 'Missed Check-ins'} value={stats.absent}
          onClick={() => setStatusFilter('absent')} active={statusFilter === 'absent'} valueClassName="text-danger-text" />
        <MetricTile label="Holidays" value={stats.holiday} detail="Excluded from rate"
          onClick={() => setStatusFilter('holiday')} active={statusFilter === 'holiday'} valueClassName="text-holiday-text" />
      </MetricGrid>

      {/* Quick Mark Any Date Card */}
      <Card className="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B705C] mb-1 dark:text-text-secondary">
              Log Any Date ({quickDate ? getDayName(quickDate) : 'Select'})
            </label>
            <Input
              type="date"
              value={quickDate}
              onChange={(e) => setQuickDate(e.target.value)}
              className="w-44"
            />
          </div>

          <div className="flex-1 min-w-0 basis-40">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B705C] mb-1 dark:text-text-secondary">
              Note (Optional)
            </label>
            <Input
              value={quickNote}
              onChange={(e) => setQuickNote(e.target.value)}
              placeholder="e.g., Sick leave, Public holiday, Half-day..."
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={() => handleQuickMark('present')}
            >
              <Check className="h-3.5 w-3.5" />
              {workspaceLabels.present}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="danger"
              onClick={() => handleQuickMark('absent')}
            >
              <X className="h-3.5 w-3.5" />
              {workspaceLabels.absent}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => handleQuickMark('holiday')}
            >
              <Palmtree className="h-3.5 w-3.5" />
              Holiday
            </Button>
          </div>
        </div>
      </Card>

      {/* Filter & Search Bar */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-0 basis-full sm:basis-56 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B705C] dark:text-text-secondary" />
            <Input
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search by date, subject, or note..."
              className="pl-9 rounded-full"
            />
          </div>

          <FilterDropdown className="w-full md:hidden" label="Status" value={statusFilter}
            onChange={setStatusFilter} options={statusOptions} />
          <div className="hidden flex-wrap md:flex items-center gap-1.5">
            {statusOptions.map((pill) => (
              <button
                key={pill.value}
                aria-pressed={statusFilter === pill.value}
                type="button"
                onClick={() => setStatusFilter(pill.value)}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all',
                  statusFilter === pill.value
                    ? 'bg-[#3A422E] text-[#FEFAE0] dark:bg-accent-primary dark:text-bg-main'
                    : 'bg-[#FEFAE0] border border-[#E5DEC9] text-[#6B705C] hover:bg-[#FAEDCD] dark:bg-bg-elevated dark:border-border-subtle dark:text-text-secondary dark:hover:bg-border-subtle'
                )}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Attendance Table */}
      <Card className="overflow-hidden">
        <div className="border-b border-[#EDE6D0] bg-[#FAEDCD]/65 text-xs font-bold text-[#6B705C] dark:border-border-subtle dark:bg-bg-elevated dark:text-text-secondary sm:hidden">
          {dateSortButton}
        </div>
        <div className="min-w-0 overflow-x-auto">
          <table role="table" className="tracker-table w-full text-left text-sm">
            <thead role="rowgroup" className="bg-[#FAEDCD]/65 text-xs font-bold uppercase tracking-wider text-[#6B705C] border-b border-[#EDE6D0] dark:bg-bg-elevated dark:text-text-secondary dark:border-border-subtle">
              <tr role="row">
                <th scope="col" role="columnheader" aria-sort={newestFirst ? 'descending' : 'ascending'} className="p-0">
                  <span className="sr-only sm:hidden">Date & Day</span>
                  <div className="hidden sm:block">{dateSortButton}</div>
                </th>
                <th scope="col" role="columnheader" className="px-4 py-3.5">Planned Schedule</th>
                <th scope="col" role="columnheader" className="px-4 py-3.5">{useCase === 'study' ? 'Mark Attendance' : 'Mark Check-in'}</th>
                <th scope="col" role="columnheader" className="px-4 py-3.5">Status</th>
                <th scope="col" role="columnheader" className="px-4 py-3.5 text-right">Clear</th>
              </tr>
            </thead>
            <tbody role="rowgroup" className="divide-y divide-[#EDE6D0] dark:divide-border-subtle">
              {filteredRows.length === 0 ? (
                <tr role="row">
                  <td role="cell" colSpan={5} className="px-6 py-12 text-center text-sm text-[#6B705C] dark:text-text-secondary">
                    No dates match your filter. Use the quick logger above to record attendance for any date.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const isPresent = row.status === 'present';
                  const isAbsent = row.status === 'absent';
                  const isHoliday = row.status === 'holiday';

                  return (
                    <tr role="row"
                      key={row.date}
                      className={cn(
                        'transition-colors',
                        isPresent &&
                          'bg-[#E9EDC9]/45 hover:bg-[#E9EDC9]/65 dark:bg-success-bg/65 dark:hover:bg-success-bg',
                        isAbsent &&
                          'bg-[#F8E2DA]/45 hover:bg-[#F8E2DA]/65 dark:bg-danger-bg/65 dark:hover:bg-danger-bg',
                        isHoliday &&
                          'bg-[#FAEDCD]/55 hover:bg-[#FAEDCD]/75 dark:bg-holiday-bg/65 dark:hover:bg-holiday-bg',
                        !row.status && 'bg-white hover:bg-[#FEFAE0]/60 dark:bg-bg-card dark:hover:bg-bg-elevated'
                      )}
                    >
                      <td role="cell" data-label="Date & day" className="px-4 py-3.5 whitespace-nowrap">
                        <p className="text-xs font-bold text-[#2B2D26] dark:text-text-primary">
                          {formatDisplayDate(row.date)}
                        </p>
                        <span className="text-[11px] text-[#6B705C] dark:text-text-secondary">
                          {row.day}
                        </span>
                      </td>

                      <td role="cell" data-label="Planned schedule" className="px-4 py-3.5">
                        {row.sessionCount > 0 ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#F6F1DF] dark:bg-bg-elevated px-2.5 py-0.5 text-[11px] font-semibold text-[#2B2D26] dark:text-text-primary">
                              <CalendarCheck2 className="h-3 w-3 text-[#6B705C] dark:text-text-secondary" />
                              {row.sessionCount}{' '}
                              {row.sessionCount === 1 ? 'session' : 'sessions'}
                            </span>
                            <span className="text-xs text-[#6B705C] dark:text-text-secondary">
                              {row.subjects.join(', ')}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-[#6B705C]/70 dark:text-text-secondary">
                            No study sessions scheduled
                          </span>
                        )}
                        {row.notes && (
                          <p className="text-[11px] text-[#6B705C] dark:text-text-secondary mt-0.5">
                            {row.notes}
                          </p>
                        )}
                      </td>

                      <td role="cell" data-label="Mark attendance" className="px-4 py-3.5 whitespace-nowrap">
                        <div className="inline-flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setAttendance(row.date, isPresent ? null : 'present')
                            }
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition-all',
                              isPresent
                                ? 'border-[#5F6B4E] bg-[#3A422E] text-[#FEFAE0] dark:border-success-text/50 dark:bg-success-bg dark:text-success-text'
                                : 'border-[#D8D0B8] bg-white text-[#6B705C] hover:border-[#5F6B4E] hover:text-[#2B2D26] dark:border-border-subtle dark:bg-bg-elevated dark:text-text-secondary dark:hover:text-text-primary'
                            )}
                          >
                            <Check className="h-3.5 w-3.5" />
                            {workspaceLabels.present}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setAttendance(row.date, isAbsent ? null : 'absent')
                            }
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition-all',
                              isAbsent
                                ? 'border-[#C86D51] bg-[#C86D51] text-white dark:border-danger-text/50 dark:bg-danger-bg dark:text-danger-text'
                                : 'border-[#D8D0B8] bg-white text-[#6B705C] hover:border-[#C86D51] hover:text-[#9C4228] dark:border-border-subtle dark:bg-bg-elevated dark:text-text-secondary dark:hover:text-danger-text'
                            )}
                          >
                            <X className="h-3.5 w-3.5" />
                            {workspaceLabels.absent}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setAttendance(row.date, isHoliday ? null : 'holiday')
                            }
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition-all',
                              isHoliday
                                ? 'border-[#D4A373] bg-[#D4A373] text-[#2B2D26] dark:border-holiday-text/50 dark:bg-holiday-bg dark:text-holiday-text'
                                : 'border-[#D8D0B8] bg-white text-[#6B705C] hover:border-[#D4A373] hover:text-[#7D552D] dark:border-border-subtle dark:bg-bg-elevated dark:text-text-secondary dark:hover:text-holiday-text'
                            )}
                          >
                            <Palmtree className="h-3.5 w-3.5" />
                            Holiday
                          </button>
                        </div>
                      </td>

                      <td role="cell" data-label="Status" className="px-4 py-3.5 whitespace-nowrap">
                        {isPresent && (
                          <Badge tone="sage">
                            <CheckCircle2 className="h-3 w-3" />
                            {workspaceLabels.present}
                          </Badge>
                        )}
                        {isAbsent && (
                          <Badge tone="terracotta">
                            <X className="h-3 w-3" />
                            {workspaceLabels.absent}
                          </Badge>
                        )}
                        {isHoliday && (
                          <Badge tone="bronze">
                            <Palmtree className="h-3 w-3" />
                            Holiday
                          </Badge>
                        )}
                        {!row.status && (
                          <Badge tone="neutral">
                            <Clock className="h-3 w-3" />
                            Unmarked
                          </Badge>
                        )}
                      </td>

                      <td role="cell" data-label="Actions" className="px-4 py-3.5 text-right">
                        {row.status ? (
                          <div className="inline-flex flex-wrap items-center gap-1">
                            <Button size="sm" variant="ghost" aria-label={`Edit attendance for ${formatDisplayDate(row.date)}`}
                              onClick={() => { if (row.status) setEditing({ date: row.date, status: row.status, notes: row.notes }); }}>
                              <Pencil size={16} />
                            </Button><button
                            type="button"
                            onClick={() => setAttendance(row.date, null)}
                            className="rounded-lg p-1.5 text-[#6B705C] hover:bg-[#F8E2DA] hover:text-[#9C4228] transition-colors dark:text-text-secondary"
                            aria-label="Clear attendance record"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button></div>
                        ) : (
                          <span className="text-xs text-[#6B705C]/40 dark:text-text-secondary">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
      {editing && <Modal open title={useCase === 'study' ? 'Edit attendance' : 'Edit check-in'}
        subtitle={formatDisplayDate(editing.date)} onClose={() => setEditing(undefined)}>
        <form className="space-y-3" onSubmit={(event) => {
          event.preventDefault();
          setAttendance(editing.date, editing.status, editing.notes);
          setEditing(undefined);
        }}>
          <label className="block text-sm font-semibold">Status
            <Select className="mt-1" value={editing.status}
              onChange={(event) => setEditing({ ...editing, status: event.target.value as AttendanceStatus })}>
              <option value="present">{workspaceLabels.present}</option>
              <option value="absent">{workspaceLabels.absent}</option>
              <option value="holiday">Holiday</option>
            </Select>
          </label>
          <label className="block text-sm font-semibold">Notes
            <textarea className="mt-1 min-h-24 w-full rounded-xl border border-border-subtle bg-bg-main p-3"
              value={editing.notes} maxLength={2000} onChange={(event) => setEditing({ ...editing, notes: event.target.value })} />
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setEditing(undefined)}>Cancel</Button>
            <Button type="submit">Save changes</Button>
          </div>
        </form>
      </Modal>}
    </div>
  );
}
