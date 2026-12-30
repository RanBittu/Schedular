import { FilterDropdown } from '@/components/ui/FilterDropdown';
import { useWeeklySubject } from '@/hooks/useWeeklySubject';
import { useMemo, useState } from 'react';
import { CalendarDays, CalendarRange, Check, Clock, Palmtree, X as XIcon } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { Card, SubjectBadge } from '@/components/ui/Primitives';
import { HeaderActionButton } from '@/components/ui/HeaderActionButton';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { formatShortDate, getDayName, getShortDayName, getWeekDates } from '@/utils/dateUtils';
import type { StudyDayItem, TaskCompletionStatus } from '@/types/scheduler';
import { cn } from '@/utils/cn';
import { EmptyWeekDayAction, WeekDayPicker } from '@/components/planner/WeekDayPicker';

const NEXT_STATUS: Record<TaskCompletionStatus, TaskCompletionStatus> = {
  pending: 'completed',
  completed: 'incomplete',
  incomplete: 'holiday',
  holiday: 'pending',
};

interface WeeklyCalendarStripProps {
  onOpenWeeklyPlanner: () => void;
  onAddSession: (date: string, subject: string) => void;
  onOpenSession: (item: StudyDayItem) => void;
}

export function WeeklyCalendarStrip({ onOpenWeeklyPlanner, onAddSession, onOpenSession }: WeeklyCalendarStripProps) {
  const { studyDaysForDates, today: todayIso, toggleTaskStatus, subjectOptions, subjectStyle, workspaceLabels, useCase } = useScheduler();
  const [daySelection, setDaySelection] = useState('');

  const weekDates = useMemo(() => getWeekDates(new Date(`${todayIso}T12:00:00`)), [todayIso]);
  const studentStudyDays = useMemo(() => studyDaysForDates(weekDates), [studyDaysForDates, weekDates]);
  const { value: subjectValue, onChange: selectSubject, options: weeklySubjects, selectedSubject, filteredSessions } =
    useWeeklySubject(subjectOptions, studentStudyDays);

  const weekDays = useMemo(() => {
    return weekDates.map((iso) => ({
      iso,
      shortDay: getShortDayName(iso),
      dayNum: iso.slice(8, 10),
      isToday: iso === todayIso,
      items: filteredSessions.filter((day) => day.date === iso),
    }));
  }, [weekDates, filteredSessions, todayIso]);

  const selectedDate = weekDays.some(({ iso }) => iso === daySelection) ? daySelection : todayIso;

  return (
    <Card className="min-w-0 space-y-3 p-3.5 max-lg:rounded-3xl sm:p-5">
      <header className="flex items-center justify-between gap-2">
        <SectionHeading title={useCase === 'study' ? 'Weekly Study Plan' : 'Weekly Schedule'} icon={CalendarDays}
          detail={`${formatShortDate(weekDays[0].iso)} – ${formatShortDate(weekDays[6].iso)}`} />
        <HeaderActionButton icon={CalendarRange} label="Open Weekly Planner" onClick={onOpenWeeklyPlanner}
          className="dark:max-lg:bg-transparent" />
      </header>

      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:border-t lg:border-border-subtle lg:pt-3">
        {weeklySubjects.length > 0 && <FilterDropdown inlineOnMobile className="lg:max-w-xs lg:flex-[1_1_12rem]"
          label={workspaceLabels.category} value={subjectValue} onChange={selectSubject} options={weeklySubjects} />}
        <WeekDayPicker days={weekDays} selectedDate={selectedDate} onSelect={setDaySelection} />
      </div>
      <div role="region" aria-label="Weekly schedule days"
        className="grid min-w-0 gap-2.5 xl:grid-cols-[repeat(7,minmax(6.5rem,1fr))] xl:overflow-x-auto xl:pb-2">
        {weekDays.map((slot) => slot.items.length === 0 ? (
          <EmptyWeekDayAction key={slot.iso} date={slot.iso} subject={selectedSubject}
            className={cn(slot.iso !== selectedDate && 'hidden xl:flex', 'xl:min-h-[138px]', slot.isToday && 'border-accent-primary')}
            onClick={() => onAddSession(slot.iso, selectedSubject)} />
        ) : (
          <div
            key={slot.iso}
            className={cn(
              'min-w-0 flex-col rounded-2xl border p-3 transition-all max-lg:border-border-subtle max-lg:bg-bg-elevated xl:flex xl:min-h-[138px]',
              slot.iso === selectedDate ? 'flex' : 'hidden',
              slot.isToday
                ? 'lg:border-[#D4A373] lg:bg-[#FAEDCD]/55 dark:lg:border-accent-secondary dark:lg:bg-[var(--accent-secondary-tint)] lg:shadow-soft'
                : 'lg:border-[#EDE6D0] lg:bg-[#FEFAE0]/45 lg:hover:bg-white dark:lg:border-border-subtle dark:lg:bg-bg-main/60 dark:lg:hover:bg-bg-elevated/70'
            )}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-baseline gap-1.5">
                <h3 className="text-sm font-bold max-lg:text-base xl:hidden">{getDayName(slot.iso)}, {formatShortDate(slot.iso)}</h3>
                <span className="hidden text-[11px] font-bold uppercase xl:inline text-[#6B705C] dark:text-text-secondary">
                  {slot.shortDay}
                </span>
                <span
                  className={cn(
                    'hidden text-sm font-extrabold xl:inline',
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

            <div className="space-y-2 xl:max-h-48 xl:overflow-y-auto xl:pr-0.5">
              {slot.items.map((item) => {
                const badgeStyle = subjectStyle(item.subject);
                return (
                  <div
                    key={item.id}
                    className="relative isolate space-y-1 rounded-xl border border-[#EDE6D0]/80 bg-white/85 p-2 hover:!border-accent-primary focus-within:!border-accent-primary max-lg:space-y-2 max-lg:p-2.5 dark:border-border-subtle dark:bg-bg-card"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1 flex-wrap min-w-0">
                        <SubjectBadge subject={item.subject} badgeStyle={badgeStyle} className="px-1.5 py-0.5 xl:text-[10px]" />
                        {item.isTest && (
                          <span className="rounded-full bg-[#D4A373]/30 px-1.5 py-0.5 text-[9px] font-bold text-[#7D552D] dark:text-holiday-text dark:bg-[var(--accent-primary-tint)]">
                            {workspaceLabels.review.toUpperCase()}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          toggleTaskStatus(item.id, NEXT_STATUS[item.status])
                        }
                        aria-label={`${item.topic}: ${item.status}. Change to ${NEXT_STATUS[item.status]}`}
                        title={`Status: ${item.status} (click to cycle)`}
                        className={cn(
                          'relative z-10 flex size-11 shrink-0 xl:size-8 items-center justify-center rounded-full border',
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

                    <button type="button" onClick={() => onOpenSession(item)}
                      aria-label={`Open ${item.topic} for ${formatShortDate(slot.iso)}`}
                      className="block w-full max-lg:min-h-11 text-left text-sm font-semibold leading-snug hover:underline after:absolute after:inset-0 after:rounded-xl xl:text-[11px]">
                      <span className="block break-words xl:line-clamp-2">
                        {item.topic}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
