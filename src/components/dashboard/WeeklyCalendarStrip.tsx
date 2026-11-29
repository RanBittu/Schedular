import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Check, Clock, Palmtree, X as XIcon } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { Card } from '@/components/ui/Primitives';
import { getShortDayName, getWeekDates, toIsoDate } from '@/utils/dateUtils';
import { getSubjectBadgeStyle } from '@/utils/gradeUtils';
import { TaskCompletionStatus } from '@/types/scheduler';
import { cn } from '@/utils/cn';

const NEXT_STATUS: Record<TaskCompletionStatus, TaskCompletionStatus> = {
  pending: 'completed',
  completed: 'incomplete',
  incomplete: 'holiday',
  holiday: 'pending',
};

interface WeeklyCalendarStripProps {
  onOpenWeeklyPlanner: () => void;
}

export function WeeklyCalendarStrip({ onOpenWeeklyPlanner }: WeeklyCalendarStripProps) {
  const { studentStudyDays, studentAttendance, toggleTaskStatus } = useScheduler();
  const todayIso = toIsoDate(new Date());

  const subjects = useMemo(() => {
    const base = ['Maths', 'Science', 'Social Science', 'English', 'Hindi'];
    const set = new Set<string>();
    studentStudyDays.forEach((d) => {
      if (d.subject) set.add(d.subject);
    });
    base.forEach((s) => set.add(s));
    return Array.from(set);
  }, [studentStudyDays]);

  const [selectedSubject, setSelectedSubject] = useState<string>(() => subjects[0] ?? 'Maths');

  useEffect(() => {
    if (!subjects.includes(selectedSubject)) {
      setSelectedSubject(subjects[0] ?? 'Maths');
    }
  }, [subjects, selectedSubject]);

  const attendanceByDate = useMemo(
    () => new Map(studentAttendance.map((a) => [a.date, a.status])),
    [studentAttendance]
  );

  const weekDays = useMemo(() => {
    const dates = getWeekDates(new Date());
    return dates.map((iso) => ({
      iso,
      shortDay: getShortDayName(iso),
      dayNum: iso.slice(8, 10),
      isToday: iso === todayIso,
      attendance: attendanceByDate.get(iso) ?? null,
      items: studentStudyDays.filter(
        (d) => d.date === iso && d.subject === selectedSubject
      ),
    }));
  }, [studentStudyDays, attendanceByDate, todayIso, selectedSubject]);

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E9EDC9] text-[#3A422E] dark:bg-success-bg dark:text-accent-secondary">
            <CalendarDays className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#2B2D26] dark:text-text-primary">
              Weekly Study Plan
            </h2>
            <p className="text-xs text-[#6B705C] dark:text-text-secondary">
              Viewing {selectedSubject} — click any dot to cycle Completed / Incomplete / Holiday
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenWeeklyPlanner}
          className="rounded-full border border-[#E5DEC9] px-3 py-1 text-xs font-semibold text-[#2B2D26] hover:bg-[#FAEDCD]/70 dark:border-border-subtle dark:text-text-primary dark:hover:bg-bg-elevated transition-colors"
        >
          Open Weekly Planner
        </button>
      </div>

      {/* Single-Subject Filter Pills */}
      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        {subjects.map((subj) => (
          <button
            key={subj}
            type="button"
            onClick={() => setSelectedSubject(subj)}
            className={cn(
              'rounded-full px-3 py-1 text-xs font-semibold transition-all',
              selectedSubject === subj
                ? 'bg-[#3A422E] text-[#FEFAE0] dark:bg-accent-primary dark:text-bg-main'
                : 'bg-[#F6F1DF] text-[#6B705C] hover:bg-[#E9EDC9] hover:text-[#2B2D26] dark:bg-bg-elevated dark:text-text-secondary dark:hover:bg-border-subtle dark:hover:text-text-primary'
            )}
          >
            {subj}
          </button>
        ))}
      </div>

      <div role="region" aria-label="Weekly study days" tabIndex={0}
        className="grid min-w-0 grid-cols-[repeat(7,minmax(7rem,1fr))] gap-2.5 overflow-x-auto overscroll-x-contain pb-2 focus-visible:outline-accent-primary">
        {weekDays.map((slot) => (
          <div
            key={slot.iso}
            className={cn(
              'flex flex-col justify-between rounded-2xl border p-3 transition-all min-h-[138px]',
              slot.isToday
                ? 'border-[#D4A373] bg-[#FAEDCD]/55 dark:border-accent-secondary dark:bg-[var(--accent-secondary-tint)] shadow-soft'
                : 'border-[#EDE6D0] bg-[#FEFAE0]/45 hover:bg-white dark:border-border-subtle dark:bg-bg-main/60 dark:hover:bg-bg-elevated/70'
            )}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-baseline gap-1.5">
                <span className="text-[11px] font-bold uppercase text-[#6B705C] dark:text-text-secondary">
                  {slot.shortDay}
                </span>
                <span
                  className={cn(
                    'text-sm font-extrabold',
                    slot.isToday
                      ? 'text-[#7D552D] dark:text-accent-secondary'
                      : 'text-[#2B2D26] dark:text-text-primary'
                  )}
                >
                  {slot.dayNum}
                </span>
              </div>

              {slot.items.length > 1 && (
                <span className="rounded-full bg-[#E9EDC9] dark:bg-success-bg px-2 py-0.5 text-[10px] font-bold text-[#3A422E] dark:text-accent-secondary">
                  {slot.items.length} tasks
                </span>
              )}
            </div>

            {slot.items.length > 0 ? (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
                {slot.items.map((item) => {
                  const badgeStyle = getSubjectBadgeStyle(item.subject);
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-[#EDE6D0]/80 bg-white/85 dark:border-border-subtle dark:bg-bg-card p-2 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1 flex-wrap min-w-0">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold truncate',
                              badgeStyle.bg,
                              badgeStyle.text
                            )}
                          >
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full"
                              style={{ backgroundColor: badgeStyle.dot }}
                            />
                            {item.subject}
                          </span>
                          {item.isTest && (
                            <span className="rounded-full bg-[#D4A373]/30 px-1.5 py-0.5 text-[9px] font-bold text-[#7D552D] dark:text-holiday-text dark:bg-[var(--accent-primary-tint)]">
                              TEST
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            toggleTaskStatus(item.id, NEXT_STATUS[item.status])
                          }
                          title={`Status: ${item.status} (click to cycle)`}
                          className={cn(
                            'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
                            item.status === 'completed' &&
                              'border-[#5F6B4E] bg-[#CCD5AE] text-[#2B2D26] dark:border-success-text/50 dark:bg-success-bg dark:text-success-text',
                            item.status === 'incomplete' &&
                              'border-[#C86D51] bg-[#F8E2DA] text-[#9C4228] dark:border-danger-text/50 dark:bg-danger-bg dark:text-danger-text',
                            item.status === 'holiday' &&
                              'border-[#D4A373] bg-[#FAEDCD] text-[#7D552D] dark:border-holiday-text/50 dark:bg-holiday-bg dark:text-holiday-text',
                            item.status === 'pending' &&
                              'border-[#D8D0B8] bg-white text-[#6B705C] dark:border-border-subtle dark:bg-bg-elevated dark:text-text-secondary'
                          )}
                        >
                          {item.status === 'completed' && <Check className="h-3 w-3" />}
                          {item.status === 'incomplete' && <XIcon className="h-3 w-3" />}
                          {item.status === 'holiday' && <Palmtree className="h-2.5 w-2.5" />}
                          {item.status === 'pending' && <Clock className="h-2.5 w-2.5" />}
                        </button>
                      </div>

                      <p className="text-[11px] font-semibold text-[#2B2D26] dark:text-text-primary line-clamp-2 leading-snug">
                        {item.topic}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="mt-4 flex flex-col items-start justify-end">
                <span className="rounded-full bg-[#F3EFE0] dark:bg-bg-elevated px-2 py-0.5 text-[10px] font-medium text-[#6B705C] dark:text-text-secondary">
                  Rest / Revision
                </span>
              </div>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}
