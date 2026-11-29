import { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck2,
  Check,
  CheckCircle2,
  Clock,
  Palmtree,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { AttendanceStatus } from '@/types/scheduler';
import { Badge, Button, Card, Input } from '@/components/ui/Primitives';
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

  const [localSearch, setLocalSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<AttendanceFilter>('all');
  const [quickDate, setQuickDate] = useState(toIsoDate(new Date()));
  const [quickNote, setQuickNote] = useState('');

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
      .sort((a, b) => a.localeCompare(b))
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
    });
  }, [mergedRows, statusFilter, effectiveQuery]);

  const handleQuickMark = (status: AttendanceStatus) => {
    if (!quickDate) return;
    setAttendance(quickDate, status, quickNote.trim() || undefined);
    setQuickNote('');
  };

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

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            onClick={() => setAttendance(toIsoDate(new Date()), 'present')}
          >
            <CheckCircle2 className="h-4 w-4" />
            {useCase === 'study' ? 'Mark Today Present' : 'Check in Today'}
          </Button>
        </div>
      </div>

      {/* Summary Bento Row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-[#3A422E] via-[#4B563B] to-[#6E7A56] dark:from-success-bg dark:via-[#2A3524] dark:to-[#36442E] dark:border dark:border-border-subtle p-4 text-[#FEFAE0] shadow-card">
          <p className="text-xs font-semibold text-[#E9EDC9] dark:text-accent-secondary">
            {useCase === 'study' ? 'Attendance Rate' : 'Check-in Rate'}
          </p>
          <p className="mt-1.5 text-3xl font-extrabold tracking-tight">{stats.rate}%</p>
          <p className="mt-1 text-[11px] text-[#E9EDC9]/80 dark:text-text-secondary">
            {useCase === 'study' ? `Target ${activeStudent.targetAttendance}% · ` : ''}{stats.workingDays} marked days
          </p>
        </div>

        <Card className="p-4">
          <p className="text-xs font-semibold text-[#6B705C] dark:text-text-secondary">
            {useCase === 'study' ? 'Days Present' : 'Days Checked In'}
          </p>
          <p className="mt-1.5 text-3xl font-extrabold text-[#3A422E] dark:text-success-text">
            {stats.present}
          </p>
          <p className="mt-1 text-[11px] text-[#6B705C] dark:text-text-secondary">
            {useCase === 'study' ? 'Counted toward attendance' : 'Counted toward check-in rate'}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-semibold text-[#6B705C] dark:text-text-secondary">
            {useCase === 'study' ? 'Days Absent' : 'Missed Check-ins'}
          </p>
          <p className="mt-1.5 text-3xl font-extrabold text-[#9C4228] dark:text-danger-text">
            {stats.absent}
          </p>
          <p className="mt-1 text-[11px] text-[#6B705C] dark:text-text-secondary">
            {useCase === 'study' ? 'Missed study days' : 'Days marked as missed'}
          </p>
        </Card>

        <Card className="p-4 bg-[#FAEDCD]/45 dark:bg-bg-elevated">
          <p className="text-xs font-semibold text-[#7D552D] dark:text-holiday-text">
            Holidays
          </p>
          <p className="mt-1.5 text-3xl font-extrabold text-[#7D552D] dark:text-holiday-text">
            {stats.holiday}
          </p>
          <p className="mt-1 text-[11px] text-[#6B705C] dark:text-text-secondary">
            Excluded from rate
          </p>
        </Card>
      </div>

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

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All Dates' },
                { id: 'present', label: workspaceLabels.present },
                { id: 'absent', label: workspaceLabels.absent },
                { id: 'holiday', label: 'Holiday' },
                { id: 'unmarked', label: 'Unmarked' },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                aria-pressed={statusFilter === pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all',
                  statusFilter === pill.id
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
        <div className="min-w-0 overflow-x-auto">
          <table role="table" className="tracker-table w-full text-left text-sm">
            <thead role="rowgroup" className="bg-[#FAEDCD]/65 text-xs font-bold uppercase tracking-wider text-[#6B705C] border-b border-[#EDE6D0] dark:bg-bg-elevated dark:text-text-secondary dark:border-border-subtle">
              <tr role="row">
                <th scope="col" role="columnheader" className="px-4 py-3.5">Date & Day</th>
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

                      <td role="cell" data-label="Clear" className="px-4 py-3.5 text-right">
                        {row.status ? (
                          <button
                            type="button"
                            onClick={() => setAttendance(row.date, null)}
                            className="rounded-lg p-1.5 text-[#6B705C] hover:bg-[#F8E2DA] hover:text-[#9C4228] transition-colors dark:text-text-secondary"
                            aria-label="Clear attendance record"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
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
    </div>
  );
}
