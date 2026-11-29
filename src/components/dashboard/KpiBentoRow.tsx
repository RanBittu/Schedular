import { ArrowUpRight, CheckCircle2, ClockAlert, FileText } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { isWithinNextDays } from '@/utils/dateUtils';
import { cn } from '@/utils/cn';

const metricCard = 'relative flex min-w-0 flex-col justify-between rounded-[20px] border p-5 text-left shadow-card';
const arrow = 'flex size-11 shrink-0 items-center justify-center rounded-full border border-border-subtle text-text-primary';

export function KpiBentoRow() {
  const { studentStudyDays, studentAttendance, studentTests, setActiveView, openAttendanceFiltered, plannerModes } = useScheduler();

  // This is a day count, not a session count: multiple subjects on one date count once.
  const totalPlanned = new Set(
    studentStudyDays.filter((day) => day.status !== 'holiday').map((day) => day.date)
  ).size;
  const hasPlanner = plannerModes.includes('planner');
  const presentDays = studentAttendance.filter((a) => a.status === 'present').length;
  const absentDays = studentAttendance.filter((a) => a.status === 'absent').length;
  const missedUncaught = studentStudyDays.filter(
    (d) => d.status === 'incomplete' && !d.catchUpCompleted
  ).length;

  const markedTotal = presentDays + absentDays;
  const attendancePct = markedTotal > 0 ? Math.round((presentDays / markedTotal) * 100) : 0;

  const upcomingTestsNext7Days = studentTests.filter(
    (t) => t.kind !== 'review' && t.status === 'pending' && isWithinNextDays(t.date, 7)
  ).length;

  return (
    <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${hasPlanner ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}>
      {/* 1. Hero Card: Total Planned Days */}
      {hasPlanner && <button type="button" onClick={() => setActiveView('planner')}
        className={cn(metricCard, 'overflow-hidden border-border-subtle bg-gradient-to-br from-[#3A422E] via-[#4B563B] to-[#6E7A56] text-[#FEFAE0] hover:border-[#CCD5AE] dark:from-success-bg dark:via-[#2A3524] dark:to-[#36442E] dark:hover:border-accent-secondary')}>
        <span className="pointer-events-none absolute -right-8 -bottom-8 h-28 w-28 rounded-full bg-[#CCD5AE]/20 blur-xl" />
        <span className="flex w-full items-start justify-between gap-2">
          <span className="text-sm font-semibold text-[#E9EDC9] dark:text-accent-secondary">
            Total Planned Days
          </span>
          <span aria-hidden="true" className={cn(arrow, 'border-transparent bg-[#FEFAE0] text-[#2B2D26] dark:bg-accent-primary dark:text-bg-main')}>
            <ArrowUpRight className="h-4 w-4" />
          </span>
        </span>
        <span className="mt-3 text-4xl font-extrabold tracking-tight">{totalPlanned}</span>
        <span className="mt-3 text-xs text-[#E9EDC9]/80 dark:text-text-secondary">Active schedule</span>
      </button>}

      {/* 2. Days Present */}
      <button type="button" onClick={() => openAttendanceFiltered('present')}
        className={cn(metricCard, 'border-border-subtle bg-bg-card hover:border-[#CCD5AE] dark:hover:border-success-text')}>
        <span className="flex w-full items-start justify-between gap-2">
          <span className="text-sm font-semibold text-[#2B2D26] dark:text-text-primary">
            Days Present
          </span>
          <span aria-hidden="true" className={arrow}>
            <ArrowUpRight className="h-4 w-4" />
          </span>
        </span>
        <span className="mt-3 text-4xl font-extrabold tracking-tight text-[#2B2D26] dark:text-text-primary">
          {presentDays}
        </span>
        <span className="mt-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#E9EDC9] dark:bg-success-bg px-2.5 py-0.5 text-[11px] font-bold text-[#3A422E] dark:text-success-text">
            <CheckCircle2 className="h-3 w-3" />
            {attendancePct}% attendance
          </span>
          <span className="text-xs text-[#6B705C] dark:text-text-secondary">of marked days</span>
        </span>
      </button>

      {/* 3. Days Absent */}
      <button type="button" onClick={() => openAttendanceFiltered('absent')}
        className={cn(metricCard, 'border-border-subtle bg-bg-card hover:border-[#F0CFC4] dark:hover:border-danger-text')}>
        <span className="flex w-full items-start justify-between gap-2">
          <span className="text-sm font-semibold text-[#2B2D26] dark:text-text-primary">
            Days Absent
          </span>
          <span aria-hidden="true" className={arrow}>
            <ArrowUpRight className="h-4 w-4" />
          </span>
        </span>
        <span className="mt-3 text-4xl font-extrabold tracking-tight text-[#2B2D26] dark:text-text-primary">
          {absentDays}
        </span>
        {hasPlanner && <span className="mt-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#F8E2DA] dark:bg-danger-bg px-2.5 py-0.5 text-[11px] font-bold text-[#9C4228] dark:text-danger-text">
            <ClockAlert className="h-3 w-3" />
            {missedUncaught} missed {missedUncaught === 1 ? 'topic' : 'topics'}
          </span>
          <span className="text-xs text-[#6B705C] dark:text-text-secondary">in catch-up queue</span>
        </span>}
      </button>

      {/* 4. Upcoming Tests */}
      <button type="button" onClick={() => setActiveView('tests')}
        className={cn(metricCard, 'border-border-subtle bg-gradient-to-br from-white to-[#FAEDCD]/45 hover:border-[#D4A373] dark:from-bg-card dark:to-bg-elevated dark:hover:border-holiday-text')}>
        <span className="flex w-full items-start justify-between gap-2">
          <span className="text-sm font-semibold text-[#2B2D26] dark:text-text-primary">
            Upcoming Tests
          </span>
          <span aria-hidden="true" className={arrow}>
            <ArrowUpRight className="h-4 w-4" />
          </span>
        </span>
        <span className="mt-3 text-4xl font-extrabold tracking-tight text-[#2B2D26] dark:text-text-primary">
          {upcomingTestsNext7Days}
        </span>
        <span className="mt-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FAEDCD] dark:bg-holiday-bg px-2.5 py-0.5 text-[11px] font-bold text-[#7D552D] dark:text-holiday-text">
            <FileText className="h-3 w-3" />
            Next 7 days
          </span>
          <span className="text-xs text-[#6B705C] dark:text-text-secondary">Scheduled exams</span>
        </span>
      </button>
    </div>
  );
}
