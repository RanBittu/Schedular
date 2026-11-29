import { useScheduler } from '@/store/SchedulerContext';
import { isWithinNextDays } from '@/utils/dateUtils';
import { Badge } from '@/components/ui/Primitives';
import { MetricGrid, MetricTile } from '@/components/ui/MetricGrid';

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
    <MetricGrid className={hasPlanner ? undefined : 'lg:grid-cols-3'}>
      {hasPlanner && <MetricTile label="Total Planned Days" value={totalPlanned} detail="Active schedule"
        onClick={() => setActiveView('planner')}
        className="bg-gradient-to-br from-[#3A422E] to-[#596344] text-[#FEFAE0] dark:from-success-bg dark:to-[#36442E]" />}
      <MetricTile label="Days Present" value={presentDays} onClick={() => openAttendanceFiltered('present')}
        detail={<Badge tone="sage" className="px-2 text-[11px]" title="Percentage of marked days">{attendancePct}% attendance</Badge>} />
      <MetricTile label="Days Absent" value={absentDays} onClick={() => openAttendanceFiltered('absent')}
        detail={hasPlanner && <Badge tone="terracotta" className="px-2 text-[11px]">{missedUncaught} missed {missedUncaught === 1 ? 'topic' : 'topics'}</Badge>} />
      <MetricTile label="Upcoming Tests" value={upcomingTestsNext7Days} onClick={() => setActiveView('tests')}
        detail={<Badge tone="bronze" className="px-2 text-[11px]">Next 7 days</Badge>}
        className={`bg-gradient-to-br from-bg-card to-bg-elevated ${hasPlanner ? '' : 'max-lg:col-span-full'}`} />
    </MetricGrid>
  );
}
