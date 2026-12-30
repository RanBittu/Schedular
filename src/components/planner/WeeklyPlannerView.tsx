import { FilterDropdown } from '@/components/ui/FilterDropdown';
import { useWeeklySubject } from '@/hooks/useWeeklySubject';
import { useMemo, useState } from 'react';
import {
  CalendarDays,
  CalendarRange,
  Check,
  Clock,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import type { StudyDayItem } from '@/types/scheduler';
import { Badge, Button, Card, Modal, SubjectBadge } from '@/components/ui/Primitives';
import { HeaderActionButton } from '@/components/ui/HeaderActionButton';
import {
  addDays,
  formatShortDate,
  getDayName,
  getShortDayName,
  getWeekDates,
} from '@/utils/dateUtils';
import { cn } from '@/utils/cn';
import { EmptyWeekDayAction, WeekDayPicker } from './WeekDayPicker';

interface WeeklyPlannerModalProps {
  open: boolean;
  onClose: () => void;
  onAddSession: (date: string, subject: string) => void;
  onOpenDate: (date: string) => void;
  onOpenSession: (item: StudyDayItem) => void;
}

export function WeeklyPlannerModal({ open, onClose, onAddSession, onOpenDate, onOpenSession }: WeeklyPlannerModalProps) {
  const { studyDaysForDates, toggleTaskStatus, today: todayIso, subjectOptions, subjectStyle, workspaceLabels } = useScheduler();

  const [weekOffset, setWeekOffset] = useState(0);
  const [daySelection, setDaySelection] = useState('');

  const weekDates = useMemo(() => {
    const anchor = addDays(new Date(`${todayIso}T12:00:00`), weekOffset * 7);
    return getWeekDates(anchor);
  }, [todayIso, weekOffset]);

  const studentStudyDays = useMemo(() => studyDaysForDates(weekDates), [studyDaysForDates, weekDates]);
  const { value: subjectValue, onChange: selectSubject, options: weeklySubjects, selectedSubject, filteredSessions } =
    useWeeklySubject(subjectOptions, studentStudyDays);

  const weekColumns = useMemo(() => {
    return weekDates.map((iso) => ({
      iso,
      shortDay: getShortDayName(iso),
      dayNum: iso.slice(8, 10),
      shortDate: formatShortDate(iso),
      isToday: iso === todayIso,
      items: filteredSessions.filter((day) => day.date === iso),
    }));
  }, [weekDates, filteredSessions, todayIso]);

  const selectedDate = weekDates.includes(daySelection) ? daySelection : weekOffset === 0 ? todayIso : weekDates[0];

  const weekSummary = useMemo(() => {
    const all = weekColumns.flatMap((c) => c.items);
    const completed = all.filter((i) => i.status === 'completed').length;
    const tests = all.filter((i) => i.isTest).length;
    return { total: all.length, completed, tests };
  }, [weekColumns]);


  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Weekly Planner"
      maxWidthClass="max-w-7xl"
    >
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-end gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Previous week"
            onClick={() => { setDaySelection(''); setWeekOffset((w) => w - 1); }}
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Prev Week</span>
          </Button>
          <Button
            type="button"
            variant={weekOffset === 0 ? 'primary' : 'outline'}
            size="sm"
            onClick={() => { setDaySelection(''); setWeekOffset(0); }}
          >
            This Week
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Next week"
            onClick={() => { setDaySelection(''); setWeekOffset((w) => w + 1); }}
          >
            <span className="hidden sm:inline">Next Week</span>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Week summary and day picker */}
      <Card className="space-y-3 p-3 max-lg:rounded-3xl sm:p-4">
        <header className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#E9EDC9] text-[#3A422E] dark:bg-success-bg dark:text-accent-secondary">
              <CalendarRange className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#2B2D26] dark:text-text-primary">
                {formatShortDate(weekDates[0])} – {formatShortDate(weekDates[6])}
              </p>
              <p className="text-xs text-[#6B705C] dark:text-text-secondary">
                {weekSummary.total} {weekSummary.total === 1 ? 'session' : 'sessions'},{' '}
                {weekSummary.completed} completed, {weekSummary.tests} {workspaceLabels.review.toLowerCase()} entries
              </p>
            </div>
          </div>

          <HeaderActionButton icon={CalendarDays} label={`Open ${workspaceLabels.planner}`}
            onClick={() => onOpenDate(selectedDate)} className="dark:max-lg:bg-transparent" />
        </header>

        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:border-t lg:border-border-subtle lg:pt-3">
          {weeklySubjects.length > 0 && <FilterDropdown inlineOnMobile className="lg:max-w-xs lg:flex-[1_1_12rem]"
            label={workspaceLabels.category} value={subjectValue} onChange={selectSubject} options={weeklySubjects} />}
          <WeekDayPicker days={weekColumns} selectedDate={selectedDate} onSelect={setDaySelection} />
        </div>
      </Card>

      <div role="region" aria-label="Weekly planner days"
        className="grid min-w-0 gap-3.5 xl:grid-cols-[repeat(7,minmax(8rem,1fr))] xl:overflow-x-auto xl:pb-2">
        {weekColumns.map((col) => col.items.length === 0 ? (
          <EmptyWeekDayAction key={col.iso} date={col.iso} subject={selectedSubject}
            className={cn(col.iso !== selectedDate && 'hidden xl:flex', 'xl:min-h-[220px]', col.isToday && 'border-accent-primary')}
            onClick={() => onAddSession(col.iso, selectedSubject)} />
        ) : (
          <Card
            key={col.iso}
            className={cn(
              'min-w-0 flex-col p-3.5 max-lg:border-border-subtle max-lg:bg-bg-elevated dark:max-lg:bg-bg-elevated xl:flex xl:min-h-[220px]',
              col.iso === selectedDate ? 'flex' : 'hidden',
              col.isToday
                ? 'lg:border-[#D4A373] lg:bg-[#FAEDCD]/40 dark:lg:border-accent-primary dark:lg:bg-bg-elevated'
                : 'lg:bg-white dark:lg:bg-bg-card'
            )}
          >
            <div>
              <div className="mb-3 flex items-center justify-between lg:border-b lg:border-[#EDE6D0] lg:pb-2 dark:lg:border-border-subtle">
                <h4 className="text-base font-bold lg:hidden">{getDayName(col.iso)}, {col.shortDate}</h4>
                <div className="hidden lg:block">
                  <span className="text-[11px] font-bold uppercase text-[#6B705C] dark:text-text-secondary block">
                    {col.shortDay}
                  </span>
                  <span
                    className={cn(
                      'text-sm font-extrabold',
                      col.isToday
                        ? 'text-[#7D552D] dark:text-accent-primary'
                        : 'text-[#2B2D26] dark:text-text-primary'
                    )}
                  >
                    {col.shortDate}
                  </span>
                </div>
                {col.isToday && (
                  <Badge tone="bronze" className="text-[10px]">
                    Today
                  </Badge>
                )}
              </div>

              <div className="space-y-2.5">
                {col.items.map((item) => {
                  const subjStyle = subjectStyle(item.subject);
                  return (
                    <div
                    key={item.id}
                    className={cn(
                      'relative isolate rounded-2xl border p-2.5 space-y-2 transition-colors hover:!border-accent-primary focus-within:!border-accent-primary',
                      item.status === 'completed' &&
                        'border-[#CCD5AE] bg-[#E9EDC9]/55 dark:border-success-text/40 dark:bg-success-bg',
                      item.status === 'incomplete' &&
                        'border-[#F0CFC4] bg-[#F8E2DA]/45 dark:border-danger-text/40 dark:bg-danger-bg',
                      item.status === 'holiday' &&
                        'border-[#D4A373]/50 bg-[#FAEDCD]/65 dark:border-holiday-text/40 dark:bg-holiday-bg',
                      item.status === 'pending' &&
                        'border-[#EDE6D0] bg-[#FEFAE0]/60 dark:border-border-subtle dark:bg-bg-elevated dark:max-lg:bg-bg-card'
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex min-w-0 flex-wrap items-center gap-1">
                        <SubjectBadge subject={item.subject} badgeStyle={subjStyle} className="px-2 py-0.5 lg:text-[10px]" />
                        {item.isTest && <Badge tone="bronze" className="px-1.5 text-[9px] uppercase lg:hidden">{workspaceLabels.review}</Badge>}
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleTaskStatus(item.id, item.status === 'completed' ? 'incomplete' : 'completed')}
                        aria-label={`Mark ${item.topic} ${item.status === 'completed' ? 'incomplete' : 'complete'}`}
                        className={cn(
                          'relative z-10 flex size-11 xl:size-8 shrink-0 items-center justify-center rounded-full border',
                          item.status === 'completed'
                            ? 'border-[#5F6B4E] bg-[#3A422E] text-[#FEFAE0] dark:border-success-text dark:bg-success-bg dark:text-success-text'
                            : 'border-[#C86D51] bg-[#C86D51] text-[#FEFAE0] dark:border-danger-text dark:bg-danger-bg dark:text-danger-text',
                          item.status === 'pending' &&
                            'max-lg:border-border-subtle max-lg:bg-bg-elevated max-lg:text-text-secondary dark:max-lg:border-border-subtle dark:max-lg:bg-bg-elevated dark:max-lg:text-text-secondary'
                        )}
                      >
                        {item.status === 'completed' && <Check className="h-3 w-3" />}
                        {item.status === 'pending' && <Clock className="size-3 lg:hidden" />}
                        {item.status !== 'completed' && <X className={cn('size-3', item.status === 'pending' && 'hidden lg:block')} />}
                      </button>
                    </div>

                    <button type="button" onClick={() => onOpenSession(item)}
                      aria-label={`Open ${item.topic} for ${col.shortDate}`}
                      className="block w-full max-lg:min-h-11 break-words text-left text-sm font-semibold leading-snug hover:underline after:absolute after:inset-0 after:rounded-2xl xl:text-xs">
                      {item.topic}
                    </button>

                    <p className="text-[10px] font-semibold text-[#6B705C] dark:text-text-secondary">
                      {{ completed: 'Complete', incomplete: 'Incomplete', pending: 'Pending', holiday: 'Holiday' }[item.status]}
                    </p>
                  </div>
                  );
                })}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
    </Modal>
  );
}
