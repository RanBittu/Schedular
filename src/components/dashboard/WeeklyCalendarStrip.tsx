import { FilterDropdown } from '@/components/ui/FilterDropdown';
import { useMemo, useState } from 'react';
import { CalendarDays, Check, Clock, Palmtree, X as XIcon } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { Button, Card } from '@/components/ui/Primitives';
import { formatShortDate, getDayName, getShortDayName, getWeekDates } from '@/utils/dateUtils';
import { subjectKey } from '@/services/subjectCategories';
import { TaskCompletionStatus } from '@/types/scheduler';
import { cn } from '@/utils/cn';
import { WeekDayPicker } from '@/components/planner/WeekDayPicker';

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
  const { studentStudyDays, today: todayIso, toggleTaskStatus, subjectOptions, subjectStyle, workspaceLabels, useCase } = useScheduler();
  const [selected, setSelectedSubject] = useState('');
  const [daySelection, setDaySelection] = useState('');

  const weekDates = useMemo(() => getWeekDates(new Date(`${todayIso}T00:00:00`)), [todayIso]);
  const selectedSubject = subjectOptions.includes(selected) ? selected :
    subjectOptions.find((subject) => studentStudyDays.some((item) =>
      weekDates.includes(item.date) && subjectKey(item.subject) === subjectKey(subject))) ?? subjectOptions[0] ?? '';

  const weekDays = useMemo(() => {
    return weekDates.map((iso) => ({
      iso,
      shortDay: getShortDayName(iso),
      dayNum: iso.slice(8, 10),
      isToday: iso === todayIso,
      items: studentStudyDays.filter(
        (d) => d.date === iso && (!selectedSubject || subjectKey(d.subject) === subjectKey(selectedSubject))
      ),
    }));
  }, [weekDates, studentStudyDays, todayIso, selectedSubject]);

  const selectedDate = weekDays.some(({ iso }) => iso === daySelection) ? daySelection : todayIso;

  return (
    <Card className="min-w-0 space-y-3 p-3.5 sm:p-5">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-success-bg text-success-text">
            <CalendarDays className="size-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold">{useCase === 'study' ? 'Weekly Study Plan' : 'Weekly Schedule'}</h2>
            <p className="text-xs text-text-secondary">{formatShortDate(weekDays[0].iso)} – {formatShortDate(weekDays[6].iso)}</p>
          </div>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={onOpenWeeklyPlanner}>Open Weekly Planner</Button>
      </header>

      {subjectOptions.length > 0 && <FilterDropdown className="xl:hidden" label={workspaceLabels.category}
          value={selectedSubject} onChange={setSelectedSubject}
          options={subjectOptions.map((subj) => ({ value: subj, label: subj }))} />}
      <div className="hidden flex-wrap items-center gap-1.5 xl:flex" role="group" aria-label="Filter weekly schedule">
        {subjectOptions.map((subj) => (
          <button
            key={subj}
            aria-pressed={selectedSubject === subj}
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

      <WeekDayPicker days={weekDays} selectedDate={selectedDate} onSelect={setDaySelection} />
      <div role="region" aria-label="Weekly schedule days"
        className="grid min-w-0 gap-2.5 xl:grid-cols-[repeat(7,minmax(6.5rem,1fr))] xl:overflow-x-auto xl:pb-2">
        {weekDays.map((slot) => (
          <div
            key={slot.iso}
            className={cn(
              'min-w-0 flex-col rounded-2xl border p-3 transition-all xl:flex xl:min-h-[138px]',
              slot.iso === selectedDate ? 'flex' : 'hidden',
              slot.isToday
                ? 'border-[#D4A373] bg-[#FAEDCD]/55 dark:border-accent-secondary dark:bg-[var(--accent-secondary-tint)] shadow-soft'
                : 'border-[#EDE6D0] bg-[#FEFAE0]/45 hover:bg-white dark:border-border-subtle dark:bg-bg-main/60 dark:hover:bg-bg-elevated/70'
            )}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-baseline gap-1.5">
                <span className="text-sm font-bold xl:hidden">{getDayName(slot.iso)}, {formatShortDate(slot.iso)}</span>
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

            {slot.items.length > 0 ? (
              <div className="space-y-2 xl:max-h-48 xl:overflow-y-auto xl:pr-0.5">
                {slot.items.map((item) => {
                  const badgeStyle = subjectStyle(item.subject);
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-[#EDE6D0]/80 bg-white/85 dark:border-border-subtle dark:bg-bg-card p-2 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1 flex-wrap min-w-0">
                          <span
                            className={cn(
                              'inline-flex items-center min-w-0 gap-1 rounded-full px-1.5 py-0.5 text-xs font-bold xl:text-[10px]',
                              badgeStyle.bg,
                              badgeStyle.text
                            )}
                          >
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full"
                              style={{ backgroundColor: badgeStyle.dot }}
                            />
                            <span className="min-w-0 break-words">{item.subject || 'Uncategorized'}</span>
                          </span>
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
                            'flex size-11 shrink-0 xl:size-8 items-center justify-center rounded-full border',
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

                      <p className="break-words text-sm font-semibold leading-snug xl:line-clamp-2 xl:text-[11px]">
                        {item.topic}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="mt-1 flex flex-col items-start justify-end xl:mt-auto">
                <span className="rounded-full bg-[#F3EFE0] dark:bg-bg-elevated px-2 py-0.5 text-[10px] font-medium text-[#6B705C] dark:text-text-secondary">
                  {selectedSubject ? `No ${selectedSubject} scheduled` : 'No sessions scheduled'}
                </span>
              </div>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}
