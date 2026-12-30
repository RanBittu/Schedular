import { QuickActions } from '@/components/ui/QuickActions';
import { openSearchSection, useSearchRequest } from '@/components/layout/searchNavigation';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { DateOrderButton } from '@/components/ui/DateOrderButton';
import { FilterDropdown } from '@/components/ui/FilterDropdown';
import { FilterBar, FilterSearch } from '@/components/ui/FilterBar';
import { MetricGrid, MetricTile } from '@/components/ui/MetricGrid';
import { StatisticsPeriodPicker } from '@/components/ui/StatisticsPeriodPicker';
import { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  List,
  Palmtree,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { attendancePeriodOptions, attendancePeriodYear, attendanceStatistics, type AttendanceStatisticsPeriod } from '@/services/attendanceStatistics';
import { AttendanceStatus } from '@/types/scheduler';
import { RequiredMark, Badge, Button, Card, Input, Modal, Select } from '@/components/ui/Primitives';
import { formatDisplayDate, getDayName, isIsoCalendarDate, toIsoDate } from '@/utils/dateUtils';
import { cn } from '@/utils/cn';
import { AttendanceCalendar, type AttendanceDay } from './AttendanceCalendar';
import './attendance.css';

type AttendanceFilter = 'all' | 'present' | 'absent' | 'holiday' | 'unmarked';

const statisticsPeriods = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
] as const;

export function AttendanceView() {
  const {
    activeStudent,
    studentAttendance, useCase, workspaceLabels,
    studentStudyDays,
    setAttendance,
    attendanceFilter,
    today,
  } = useScheduler();

  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const [anchor, setAnchor] = useState('');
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
  const [statisticsPeriod, setStatisticsPeriod] = useState<AttendanceStatisticsPeriod>('weekly');
  const [statisticsDate, setStatisticsDate] = useState('');
  const [quickDate, setQuickDate] = useState(toIsoDate(new Date()));
  const [quickNote, setQuickNote] = useState('');
  const [editing, setEditing] = useState<{ date: string; status: AttendanceStatus | null; notes: string }>();

  // Dashboard navigation can hand off a specific attendance view. Manual navigation
  // resets the shared intent to "all", so a previous card click never leaks forward.
  useEffect(() => {
    setStatusFilter(attendanceFilter);
  }, [attendanceFilter]);

  const [checkInSearchCount, setCheckInSearchCount] = useState(0);
  useSearchRequest('attendance', (request) => {
    if (request.kind === 'section') {
      if (request.id === 'attendance-check-in') setCheckInSearchCount((count) => count + 1);
      else openSearchSection(request.id);
    }
    if (request.kind === 'record') {
      const record = studentAttendance.find(({ id }) => id === request.id);
      if (record) setEditing({ date: record.date, status: record.status, notes: record.notes ?? '' });
    }
  });

  const effectiveQuery = localSearch.trim().toLowerCase();

  const selectedStatisticsDate = statisticsDate || today;
  const month = selectedStatisticsDate.slice(0, 7);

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

    const allDates = new Set<string>();
    if (view === 'list') {
      attByDate.forEach((_, date) => allDates.add(date));
      studyByDate.forEach((_, date) => allDates.add(date));
    } else {
      const last = new Date(`${month}-01T12:00:00`);
      last.setMonth(last.getMonth() + 1, 0);
      for (let day = 1; day <= last.getDate(); day++) {
        allDates.add(`${month}-${String(day).padStart(2, '0')}`);
      }
    }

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
  }, [studentAttendance, studentStudyDays, month, view]);
  const stats = useMemo(() => attendanceStatistics(studentAttendance, statisticsPeriod, selectedStatisticsDate),
    [studentAttendance, statisticsPeriod, selectedStatisticsDate]);
  const statisticsTitle = useCase === 'study' ? 'Attendance statistics' : 'Check-in statistics';
  const statisticsYear = attendancePeriodYear(statisticsPeriod, selectedStatisticsDate);
  const currentYear = attendancePeriodYear(statisticsPeriod, today);
  const periodOptions = useMemo(() => attendancePeriodOptions(statisticsPeriod, statisticsYear), [statisticsPeriod, statisticsYear]);
  const yearOptions = useMemo(() => [...new Set([
    currentYear, statisticsYear - 1, statisticsYear, statisticsYear + 1,
    ...studentAttendance.filter(({ date }) => isIsoCalendarDate(date)).map(({ date }) => attendancePeriodYear(statisticsPeriod, date)),
  ])].filter((year) => year > 0 && year < 10000).sort((a, b) => b - a), [currentYear, statisticsYear, studentAttendance, statisticsPeriod]);

  const selectStatisticsYear = (year: number) => {
    const index = Math.max(0, periodOptions.findIndex(({ date }) => date === stats.start));
    const next = attendancePeriodOptions(statisticsPeriod, year);
    setStatisticsDate(next[Math.min(index, next.length - 1)].date);
  };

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
    }).sort((a, b) => view === 'list' && newestFirst ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date));
  }, [mergedRows, statusFilter, effectiveQuery, newestFirst, view]);

  const clearFilters = () => { setStatusFilter('all'); setLocalSearch(''); };
  const resetSelection = (enabled: boolean) => {
    setSelected(enabled ? new Set() : null);
    setAnchor('');
  };
  const selectDay = (row: AttendanceDay, range: boolean) => {
    if (!selected) {
      setEditing({ date: row.date, status: row.status, notes: row.notes });
      return;
    }
    const next = new Set(selected);
    if (range && anchor && filteredRows.some(day => day.date === anchor)) {
      const [start, end] = [anchor, row.date].sort();
      for (const day of filteredRows) {
        if (day.date >= start && day.date <= end) next.add(day.date);
      }
    } else {
      if (next.has(row.date)) next.delete(row.date);
      else next.add(row.date);
      setAnchor(row.date);
    }
    setSelected(next);
  };
  const hiddenCount = selected ? selected.size - filteredRows.filter(row => selected.has(row.date)).length : 0;
  const markSelected = (status: AttendanceStatus) => {
    if (!selected?.size) return;
    setAttendance([...selected], status);
    resetSelection(false);
  };
  const editingDay = editing && mergedRows.find(row => row.date === editing.date);
  const hasRecord = editing && studentAttendance.some(record => record.date === editing.date);

  const handleQuickMark = (status: AttendanceStatus) => {
    if (!quickDate) return;
    setAttendance(quickDate, status, quickNote.trim() || undefined);
    setQuickNote('');
  };

  const toggleDateOrder = () => setNewestFirst((current) => !current);
  const dateSortButton = <DateOrderButton newestFirst={newestFirst} onToggle={toggleDateOrder} />;

  return (
    <div className="touch-controls space-y-5">
      <header className="attendance-header flex flex-wrap items-center justify-between gap-x-6 gap-y-4 rounded-[20px] border border-border-subtle p-4 sm:p-5">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-accent-primary/30 bg-bg-main/70 text-holiday-text sm:size-14">
            <CalendarCheck2 size={23} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="break-words text-2xl font-extrabold leading-tight tracking-tight text-text-primary sm:text-3xl">
              {workspaceLabels.attendance}
            </h1>
            <p className="mt-1 break-words text-sm font-medium text-text-secondary">{activeStudent.name}</p>
          </div>
        </div>
        <QuickActions revealCount={checkInSearchCount}>
          <Button type="button" onClick={() => setAttendance(toIsoDate(new Date()), 'present')}>
            <CheckCircle2 className="size-4" aria-hidden="true" />
            {useCase === 'study' ? 'Mark Today Present' : 'Check in Today'}
          </Button>
        </QuickActions>
      </header>

      <section aria-labelledby="attendance-statistics-heading" className="attendance-statistics">
        <Card className="p-4 sm:p-5">
          <div className="attendance-statistics-header border-b border-border-subtle pb-4">
            <div className="min-w-0">
              <h2 id="attendance-statistics-heading" tabIndex={-1} className="text-lg font-bold tracking-tight">{statisticsTitle}</h2>
              <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-text-secondary sm:text-sm">
                <CalendarDays size={15} className="shrink-0" aria-hidden="true" />
                <span>{formatDisplayDate(stats.start)} – {formatDisplayDate(stats.end)}</span>
              </p>
            </div>
            <div className="attendance-statistics-controls min-w-0">
              <StatisticsPeriodPicker label={`${statisticsTitle} period`} value={statisticsPeriod}
                options={statisticsPeriods} onChange={setStatisticsPeriod} className="w-full flex-nowrap p-0.5 [&>button]:flex-1" />
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-2">
                <label className="block min-w-0 text-xs font-semibold text-text-secondary">
                  {statisticsPeriod === 'weekly' ? 'Week' : 'Month'}
                  <Select className="mt-1 truncate" value={stats.start} onChange={(event) => setStatisticsDate(event.target.value)}>
                    {periodOptions.map(({ date, label }) => <option key={date} value={date}>{label}</option>)}
                  </Select>
                </label>
                <label className="block text-xs font-semibold text-text-secondary">
                  Year
                  <Select className="mt-1" value={statisticsYear} onChange={(event) => selectStatisticsYear(Number(event.target.value))}>
                    {yearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
                  </Select>
                </label>
              </div>
            </div>
          </div>
          <MetricGrid className="mt-4 [&>div]:rounded-xl [&>div]:bg-bg-elevated/65 [&>div]:shadow-none">
            <MetricTile label={useCase === 'study' ? 'Attendance Rate' : 'Check-in Rate'} value={stats.rate === null ? '—' : `${stats.rate}%`}
              icon={CalendarCheck2} tone="success"
              detail={stats.rate === null ? 'No eligible days' : useCase === 'study' ? `Target ${activeStudent.targetAttendance}%` : `${stats.workingDays} marked days`} />
            <MetricTile label={useCase === 'study' ? 'Days Present' : 'Days Checked In'} value={stats.present} icon={Check} tone="success" />
            <MetricTile label={useCase === 'study' ? 'Days Absent' : 'Missed Check-ins'} value={stats.absent} icon={X} tone="danger" />
            <MetricTile label="Holidays" value={stats.holiday} icon={Palmtree} tone="attention" detail="Excluded from rate" />
          </MetricGrid>
        </Card>
      </section>

      {/* Quick Mark Any Date Card */}
      <Card id="attendance-log" tabIndex={-1} className="space-y-4 p-4 sm:p-5">
        <SectionHeading title="Log attendance" icon={CalendarCheck2} />
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="quick-attendance-date" className="block text-[11px] font-bold uppercase tracking-wider text-[#6B705C] mb-1 dark:text-text-secondary">
              Log Any Date ({quickDate ? getDayName(quickDate) : 'Select'})<RequiredMark />
            </label>
            <Input
              type="date"
              id="quick-attendance-date"
              required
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

      <FilterBar>
        <FilterSearch value={localSearch} onChange={setLocalSearch} placeholder="Date, subject, or note" />
        <FilterDropdown className="flex-[1_1_10rem]" label="Status" value={statusFilter}
          onChange={setStatusFilter} options={statusOptions} />
      </FilterBar>

      {selected && <div className="attendance-selection sticky top-1 z-20 flex flex-wrap items-center gap-2 rounded-2xl border border-accent-primary bg-bg-card p-2 shadow-md">
        <span role="status" className="mr-auto px-1 text-xs font-bold">
          {selected.size} selected{hiddenCount > 0 && ` (${hiddenCount} hidden)`}
        </span>
        {selected.size > 0 && <>
          <Button size="sm" variant="outline" onClick={() => resetSelection(true)}>Clear Selection</Button>
          <div className="flex grow basis-64 gap-1">
            <Button className="flex-1 px-1" size="sm" onClick={() => markSelected('present')}>{workspaceLabels.present}</Button>
            <Button className="flex-1 px-1" size="sm" variant="danger" onClick={() => markSelected('absent')}>{workspaceLabels.absent}</Button>
            <Button className="flex-1 px-1" size="sm" variant="secondary" onClick={() => markSelected('holiday')}>Holiday</Button>
          </div>
        </>}
        {!selected.size && <span className="text-xs text-text-secondary">Tap dates or Shift-click a range.</span>}
      </div>}
      <Card id="attendance-history" tabIndex={-1} className="tracker-panel min-w-0 overflow-hidden">
        <div className="attendance-toolbar grid items-center gap-3 border-b border-border-subtle px-3 py-3 sm:px-5">
          <div role="group" aria-label="Attendance view" className="attendance-switch" data-view={view}>
            <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>
              <List size={16} aria-hidden="true" /> List
            </button>
            <button type="button" aria-pressed={view === 'calendar'} onClick={() => setView('calendar')}>
              <CalendarDays size={16} aria-hidden="true" /> Calendar
            </button>
          </div>
          <SectionHeading title={view === 'calendar' ? 'Attendance calendar' : 'Attendance history'} icon={CalendarCheck2}
            detail={`${filteredRows.length} ${filteredRows.length === 1 ? 'date' : 'dates'} shown`} />
          <Button size="sm" variant={selected ? 'primary' : 'outline'} aria-pressed={!!selected}
            onClick={() => resetSelection(!selected)}>{selected ? 'Done' : 'Select Days'}</Button>
        </div>
        {view === 'calendar' ? <AttendanceCalendar month={month} today={today} rows={mergedRows} matches={filteredRows}
          labels={{ present: workspaceLabels.present, absent: workspaceLabels.absent, holiday: 'Holiday', unmarked: 'Unmarked' }}
          selected={selected} onMonth={setStatisticsDate} onDay={selectDay} clearFilters={clearFilters} /> : <>
          <Button type="button" variant="outline" size="sm" onClick={toggleDateOrder}
            aria-label={newestFirst ? 'Newest first. Sort oldest first' : 'Oldest first. Sort newest first'}
            className="my-1 ml-3 whitespace-nowrap px-2.5 lg:hidden">
            {newestFirst ? 'Newest first' : 'Oldest first'}
          </Button>
        <div className="hidden lg:block">
          <div className="tracker-sort-mobile border-b border-[#EDE6D0] bg-[#FAEDCD]/65 text-xs font-bold text-[#6B705C] dark:border-border-subtle dark:bg-bg-elevated dark:text-text-secondary">
            {dateSortButton}
          </div>
        </div>
        <div className="min-w-0 overflow-x-auto">
          <table role="table" className="tracker-table w-full text-left text-sm">
            <thead role="rowgroup" className="bg-[#FAEDCD]/65 text-xs font-bold uppercase tracking-wider text-[#6B705C] border-b border-[#EDE6D0] dark:bg-bg-elevated dark:text-text-secondary dark:border-border-subtle">
              <tr role="row">
                <th scope="col" role="columnheader" aria-sort={newestFirst ? 'descending' : 'ascending'} className="p-0">
                  <span className="sr-only tracker-sort-mobile">Date & Day</span>
                  <div className="tracker-sort-column">
                    <span className="block px-4 py-3.5 lg:hidden">Date &amp; Day</span>
                    <div className="hidden lg:block">{dateSortButton}</div>
                  </div>
                </th>
                <th scope="col" role="columnheader" className="px-4 py-3.5">Planned Schedule</th>
                {!selected && <th scope="col" role="columnheader" className="px-4 py-3.5">{useCase === 'study' ? 'Mark Attendance' : 'Mark Check-in'}</th>}
                <th scope="col" role="columnheader" className="px-4 py-3.5">Status</th>
                {!selected && <th scope="col" role="columnheader" className="px-4 py-3.5 text-right">Clear</th>}
              </tr>
            </thead>
            <tbody role="rowgroup" className="divide-y divide-[#EDE6D0] dark:divide-border-subtle">
              {filteredRows.length === 0 ? (
                <tr role="row">
                  <td role="cell" colSpan={selected ? 3 : 5} className="px-6 py-12 text-center text-sm text-[#6B705C] dark:text-text-secondary">
                    {statusFilter !== 'all' || localSearch ? <>No dates match your filters.
                      <Button type="button" size="sm" variant="outline" className="mx-auto mt-2 flex"
                        onClick={clearFilters}>Clear filters</Button>
                    </> : 'Use the quick logger above to record attendance for any date.'}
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
                      onClick={selected ? event => selectDay(row, event.shiftKey) : undefined}
                      className={cn(
                        'transition-colors',
                        selected && 'cursor-pointer select-none',
                        selected?.has(row.date) && 'attendance-selected',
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
                        {selected && <input type="checkbox" className="float-left mr-2 mt-1 size-5 accent-[#536044]"
                          aria-label={`Select ${formatDisplayDate(row.date)}`} checked={selected.has(row.date)} readOnly />}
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

                      {!selected && <td role="cell" data-label="Mark attendance" className="px-4 py-3.5 whitespace-nowrap">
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
                      </td>}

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

                      {!selected && <td role="cell" data-wide className="px-4 py-3.5 text-right">
                        {row.status ? (
                          <div className="inline-flex flex-wrap items-center gap-1">
                            <Button size="sm" variant="outline" aria-label={`Edit attendance for ${formatDisplayDate(row.date)}`}
                              onClick={() => { if (row.status) setEditing({ date: row.date, status: row.status, notes: row.notes }); }}>
                              <Pencil size={16} /> Edit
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
                      </td>}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        </>}
      </Card>
      {editing && <Modal open title={useCase === 'study' ? 'Edit attendance' : 'Edit check-in'}
        subtitle={formatDisplayDate(editing.date)} onClose={() => setEditing(undefined)}>
        <form className="space-y-3" onSubmit={(event) => {
          event.preventDefault();
          if (!editing.status) return;
          setAttendance(editing.date, editing.status, editing.notes);
          setEditing(undefined);
        }}>
          {editingDay && <p className="break-words text-sm text-text-secondary">
            {editingDay.day} · {editingDay.sessionCount ? `${editingDay.sessionCount} scheduled · ${editingDay.subjects.join(', ')}` : 'No sessions scheduled'}
          </p>}
          <label className="block text-sm font-semibold">Status
            <Select className="mt-1" required value={editing.status ?? ''}
              onChange={(event) => setEditing({ ...editing, status: event.target.value as AttendanceStatus })}>
              <option value="" disabled>Unmarked</option>
              <option value="present">{workspaceLabels.present}</option>
              <option value="absent">{workspaceLabels.absent}</option>
              <option value="holiday">Holiday</option>
            </Select>
          </label>
          <label className="block text-sm font-semibold">Notes
            <textarea className="mt-1 min-h-24 w-full rounded-xl border border-border-subtle bg-bg-main p-3"
              value={editing.notes} maxLength={2000} onChange={(event) => setEditing({ ...editing, notes: event.target.value })} />
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            {hasRecord && <Button type="button" variant="danger" className="mr-auto"
              onClick={() => { setAttendance(editing.date, null); setEditing(undefined); }}>Clear attendance</Button>}
            <Button type="button" variant="outline" onClick={() => setEditing(undefined)}>Cancel</Button>
            <Button type="submit" disabled={!editing.status}>Save changes</Button>
          </div>
        </form>
      </Modal>}
    </div>
  );
}
