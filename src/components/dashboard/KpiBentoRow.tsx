import { CalendarDays, CalendarCheck2, CalendarX2, ClipboardList } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { isWithinNextDays } from '@/utils/dateUtils';
import { Badge } from '@/components/ui/Primitives';
import { MetricGrid, MetricTile } from '@/components/ui/MetricGrid';

export function KpiBentoRow() {
  const { studentStudyDays, studentAttendance, studentTests, setActiveView, openAttendanceFiltered, isViewAvailable } = useScheduler();

  // This is a day count, not a session count: multiple subjects on one date count once.
  const totalPlanned = new Set(
    studentStudyDays.filter((day) => day.status !== 'holiday').map((day) => day.date)
  ).size;
  const hasPlanner = isViewAvailable('planner');
  const hasAttendance = isViewAvailable('attendance');
  const hasTests = isViewAvailable('tests');
  const tileCount = Number(hasPlanner) + 2 * Number(hasAttendance) + Number(hasTests);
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

  if (!tileCount) return null;

  return (
    <MetricGrid className={['', 'grid-cols-1 lg:grid-cols-1', 'lg:grid-cols-2', 'lg:grid-cols-3'][tileCount]}>
      {hasPlanner && <MetricTile label="Total Planned Days" value={totalPlanned} icon={CalendarDays} detail="Active schedule"
        onClick={() => setActiveView('planner')} />}
      {hasAttendance && <>
        <MetricTile label="Days Present" value={presentDays} icon={CalendarCheck2} tone="success" onClick={() => openAttendanceFiltered('present')}
          detail={<Badge tone="sage" className="px-2 text-[11px]" title="Percentage of marked days">{attendancePct}% attendance</Badge>} />
        <MetricTile label="Days Absent" value={absentDays} icon={CalendarX2} tone="danger" onClick={() => openAttendanceFiltered('absent')}
          detail={hasPlanner && <Badge tone="terracotta" className="px-2 text-[11px]">{missedUncaught} missed {missedUncaught === 1 ? 'topic' : 'topics'}</Badge>} />
      </>}
      {hasTests && <MetricTile label="Upcoming Tests" value={upcomingTestsNext7Days} icon={ClipboardList} tone="attention" onClick={() => setActiveView('tests')}
        detail={<Badge tone="bronze" className="px-2 text-[11px]">Next 7 days</Badge>}
        className={tileCount === 3 ? 'max-lg:col-span-full' : undefined} />}
    </MetricGrid>
  );
}
