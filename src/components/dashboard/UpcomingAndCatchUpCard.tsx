import { RevisionTestReadiness } from '@/components/syllabus/RevisionTestLink';
import { useMemo } from 'react';
import { ArrowUpRight, BookMarked, CalendarClock, CheckCircle2, RotateCcw } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { Badge, Card } from '@/components/ui/Primitives';
import { HeaderActionButton } from '@/components/ui/HeaderActionButton';
import { formatShortDate } from '@/utils/dateUtils';
import { isReviewUseCase } from '@/services/workspaceModes';
import { cn } from '@/utils/cn';

export function UpcomingAndCatchUpCard({ showTests }: { showTests: boolean }) {
  const { studentTests, syllabus, studentStudyDays, toggleCatchUpDone, setActiveView, plannerModes, workspaceLabels, useCase, subjectStyle, today: todayIso } =
    useScheduler();

  const upcomingTests = useMemo(
    () =>
      studentTests
        .filter((t) => (t.kind === 'review') === isReviewUseCase(useCase) && t.status === 'pending' && t.date >= todayIso)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 4),
    [studentTests, todayIso, useCase]
  );

  const catchUpQueue = useMemo(
    () =>
      studentStudyDays
        .filter((d) => d.status === 'incomplete' && !d.catchUpCompleted)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [studentStudyDays]
  );

  return (
    <Card className="min-w-0 p-4 sm:p-5 flex flex-col justify-between gap-5 h-full w-full">
      {/* Upcoming Deadlines / Tests */}
      {showTests && <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#FAEDCD] text-[#7D552D] dark:bg-holiday-bg dark:text-holiday-text">
              <CalendarClock className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#2B2D26] dark:text-text-primary">
                {workspaceLabels.upcoming}
              </h2>
              <p className="text-[11px] text-[#6B705C] dark:text-text-secondary">
                {useCase === 'study' ? 'Next scheduled exams' : 'Next scheduled dates'}
              </p>
            </div>
          </div>
          <HeaderActionButton icon={ArrowUpRight} label="View All" onClick={() => setActiveView('tests')} />
        </div>

        {upcomingTests.length === 0 ? (
          <p className="rounded-2xl bg-[#FEFAE0] dark:bg-bg-elevated px-3.5 py-3 text-xs text-[#6B705C] dark:text-text-secondary">
            No upcoming entries. Add one in {workspaceLabels.tracker}.
          </p>
        ) : (
          <div className="space-y-2">
            {upcomingTests.map((test) => {
              const style = subjectStyle(test.subject);
              const chapters = syllabus.chapters.filter(({ id }) => test.syllabusChapterIds?.includes(id));
              return (
                <div
                  key={test.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-[#EDE6D0] bg-[#FEFAE0]/55 dark:border-border-subtle dark:bg-bg-elevated px-3 py-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: style.dot }}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#2B2D26] dark:text-text-primary">
                        {test.title}
                      </p>
                      <p className="text-[11px] text-[#6B705C] dark:text-text-secondary">
                        {test.subject || 'Uncategorized'} · Due {formatShortDate(test.date)}
                      </p>
                      {test.revisionPlanId && <RevisionTestReadiness planId={test.revisionPlanId} />}
                      {chapters.length > 0 && <p className="text-[11px] text-text-secondary">{chapters.map(({ title }) => title).join(' · ')}</p>}
                    </div>
                  </div>
                  <Badge tone="bronze" className="shrink-0 text-[10px]">
                    {test.date === todayIso ? 'Today' : formatShortDate(test.date)}
                  </Badge>
                </div>
              );
            })}
          </div>
        )}
      </div>}

      {/* Needs Catch-Up Queue */}
      {plannerModes.includes('planner') && <div className={showTests ? "border-t border-[#EDE6D0] dark:border-border-subtle pt-4" : undefined}>
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F8E2DA] text-[#9C4228] dark:bg-danger-bg dark:text-danger-text">
              <RotateCcw className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#2B2D26] dark:text-text-primary">
                Needs Catch-Up
              </h3>
              <p className="text-[11px] text-[#6B705C] dark:text-text-secondary">
                Auto-queued from Incomplete topics
              </p>
            </div>
          </div>
          <Badge tone={catchUpQueue.length > 0 ? 'terracotta' : 'sage'}>
            {catchUpQueue.length} pending
          </Badge>
        </div>

        {catchUpQueue.length === 0 ? (
          <div className="flex items-center gap-2 rounded-2xl bg-[#E9EDC9]/55 dark:bg-success-bg px-3.5 py-3 text-xs font-medium text-[#3A422E] dark:text-success-text">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            All caught up! No missed sessions pending.
          </div>
        ) : (
          <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
            {catchUpQueue.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[#F0CFC4] bg-[#F8E2DA]/45 dark:border-danger-text/30 dark:bg-danger-bg px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <BookMarked className="h-3.5 w-3.5 shrink-0 text-[#9C4228] dark:text-danger-text" />
                    <p className="truncate text-xs font-bold text-[#2B2D26] dark:text-text-primary">
                      {item.topic}
                    </p>
                  </div>
                  <p className="text-[11px] text-[#6B705C] dark:text-text-secondary ml-5">
                    {item.subject} • Missed {formatShortDate(item.date)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleCatchUpDone(item.id)}
                  className={cn(
                    'min-h-11 shrink-0 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#3A422E] border border-[#CCD5AE] hover:bg-[#CCD5AE]/50 dark:bg-bg-elevated dark:text-accent-secondary dark:border-border-subtle dark:hover:bg-border-subtle transition-colors'
                  )}
                >
                  Mark Done
                </button>
              </div>
            ))}
          </div>
        )}
      </div>}
    </Card>
  );
}
