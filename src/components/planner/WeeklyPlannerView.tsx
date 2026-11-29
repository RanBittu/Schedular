import { useMemo, useState } from 'react';
import {
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { Badge, Button, Card, Modal } from '@/components/ui/Primitives';
import {
  addDays,
  formatShortDate,
  getShortDayName,
  getWeekDates,
} from '@/utils/dateUtils';
import { subjectKey } from '@/services/subjectCategories';
import { cn } from '@/utils/cn';

interface WeeklyPlannerModalProps {
  open: boolean;
  onClose: () => void;
}

export function WeeklyPlannerModal({ open, onClose }: WeeklyPlannerModalProps) {
  const { studentStudyDays, toggleTaskStatus, setActiveView, today: todayIso, subjectOptions, subjectStyle, workspaceLabels } = useScheduler();

  const [selected, setSelectedSubject] = useState(() => subjectOptions[0] ?? '');
  const selectedSubject = subjectOptions.includes(selected) ? selected : '';
  const subjects = ['', ...subjectOptions];
  const selectedLabel = selectedSubject || `All ${workspaceLabels.categories.toLowerCase()}`;
  const [weekOffset, setWeekOffset] = useState(0);

  const weekDates = useMemo(() => {
    const anchor = addDays(new Date(`${todayIso}T00:00:00`), weekOffset * 7);
    return getWeekDates(anchor);
  }, [todayIso, weekOffset]);

  const weekColumns = useMemo(() => {
    return weekDates.map((iso) => ({
      iso,
      shortDay: getShortDayName(iso),
      dayNum: iso.slice(8, 10),
      shortDate: formatShortDate(iso),
      isToday: iso === todayIso,
      items: studentStudyDays.filter(
        (d) => d.date === iso && (!selectedSubject || subjectKey(d.subject) === subjectKey(selectedSubject))
      ),
    }));
  }, [weekDates, studentStudyDays, selectedSubject, todayIso]);

  const weekSummary = useMemo(() => {
    const all = weekColumns.flatMap((c) => c.items);
    const completed = all.filter((i) => i.status === 'completed').length;
    const incomplete = all.filter((i) => i.status === 'incomplete').length;
    const tests = all.filter((i) => i.isTest).length;
    return { total: all.length, completed, incomplete, tests };
  }, [weekColumns]);


  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Weekly Planner"
      subtitle="Review the week by category or see the full schedule."
      maxWidthClass="max-w-7xl"
    >
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-end gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setWeekOffset((w) => w - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
            Prev Week
          </Button>
          <Button
            type="button"
            variant={weekOffset === 0 ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setWeekOffset(0)}
          >
            This Week
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setWeekOffset((w) => w + 1)}
          >
            Next Week
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Weekly category filters */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E9EDC9] text-[#3A422E] dark:bg-success-bg dark:text-accent-secondary">
              <CalendarRange className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#2B2D26] dark:text-text-primary">
                {formatShortDate(weekDates[0])} – {formatShortDate(weekDates[6])}
              </p>
              <p className="text-xs text-[#6B705C] dark:text-text-secondary">
                Showing{' '}
                <span className="font-semibold text-[#2B2D26] dark:text-text-primary">
                  {selectedLabel}
                </span>{' '}
                ({weekSummary.total} {weekSummary.total === 1 ? 'session' : 'sessions'},{' '}
                {weekSummary.completed} completed, {weekSummary.tests} {workspaceLabels.review.toLowerCase()} entries)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => { setActiveView('planner'); onClose(); }}
            className="rounded-full border border-[#E5DEC9] px-3 py-1 text-xs font-semibold text-[#2B2D26] hover:bg-[#FAEDCD]/70 dark:border-border-subtle dark:text-text-primary dark:hover:bg-bg-elevated transition-colors"
          >
            Open {workspaceLabels.planner}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#EDE6D0] dark:border-border-subtle pt-3">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B705C] dark:text-text-secondary mr-1">
            {workspaceLabels.category}
          </span>
          {subjects.map((subj) => {
            const active = selectedSubject === subj;
            return (
              <button
                key={subj}
                aria-pressed={active}
                type="button"
                onClick={() => setSelectedSubject(subj)}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all',
                  active
                    ? 'bg-[#3A422E] text-[#FEFAE0] dark:bg-accent-primary dark:text-bg-main shadow-xs'
                    : 'bg-[#F6F1DF] text-[#6B705C] hover:bg-[#E9EDC9] hover:text-[#2B2D26] dark:bg-bg-elevated dark:text-text-secondary dark:hover:bg-border-subtle dark:hover:text-text-primary'
                )}
              >
                {subj || 'All'}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Seven-day schedule */}
      <div role="region" aria-label="Weekly planner days" tabIndex={0}
        className="grid min-w-0 grid-cols-[repeat(7,minmax(8rem,1fr))] gap-3.5 overflow-x-auto overscroll-x-contain pb-2 focus-visible:outline-accent-primary">
        {weekColumns.map((col) => (
          <Card
            key={col.iso}
            className={cn(
              'p-3.5 min-w-0 flex flex-col justify-between min-h-[220px]',
              col.isToday
                ? 'border-[#D4A373] bg-[#FAEDCD]/40 dark:border-accent-primary dark:bg-bg-elevated'
                : 'bg-white dark:bg-bg-card'
            )}
          >
            <div>
              <div className="flex items-center justify-between border-b border-[#EDE6D0] dark:border-border-subtle pb-2 mb-3">
                <div>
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

              {col.items.length === 0 ? (
                <div className="flex h-28 items-center justify-center rounded-2xl border border-dashed border-[#E5DEC9] bg-[#FEFAE0]/45 dark:border-border-subtle dark:bg-bg-main/50 px-2 text-center text-[11px] text-[#6B705C] dark:text-text-secondary">
                  {selectedSubject ? `No ${selectedSubject} scheduled` : 'No sessions scheduled'}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {col.items.map((item) => {
                    const subjStyle = subjectStyle(item.subject);
                    return (
                      <div
                      key={item.id}
                      className={cn(
                        'rounded-2xl border p-2.5 space-y-2 transition-colors',
                        item.status === 'completed' &&
                          'border-[#CCD5AE] bg-[#E9EDC9]/55 dark:border-success-text/40 dark:bg-success-bg',
                        item.status === 'incomplete' &&
                          'border-[#F0CFC4] bg-[#F8E2DA]/45 dark:border-danger-text/40 dark:bg-danger-bg',
                        item.status === 'holiday' &&
                          'border-[#D4A373]/50 bg-[#FAEDCD]/65 dark:border-holiday-text/40 dark:bg-holiday-bg',
                        item.status === 'pending' &&
                          'border-[#EDE6D0] bg-[#FEFAE0]/60 dark:border-border-subtle dark:bg-bg-elevated'
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold',
                            subjStyle.bg,
                            subjStyle.text
                          )}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: subjStyle.dot }}
                          />
                          {item.subject || 'Uncategorized'}
                        </span>

                        <button
                          type="button"
                          onClick={() => toggleTaskStatus(item.id, item.status === 'completed' ? 'incomplete' : 'completed')}
                          title={`Mark ${item.status === 'completed' ? 'incomplete' : 'complete'}`}
                          className={cn(
                            'flex size-11 lg:size-8 shrink-0 items-center justify-center rounded-full border',
                            item.status === 'completed'
                              ? 'border-[#5F6B4E] bg-[#3A422E] text-[#FEFAE0] dark:border-success-text dark:bg-success-bg dark:text-success-text'
                              : 'border-[#C86D51] bg-[#C86D51] text-[#FEFAE0] dark:border-danger-text dark:bg-danger-bg dark:text-danger-text'
                          )}
                        >
                          {item.status === 'completed' && <Check className="h-3 w-3" />}
                          {item.status !== 'completed' && <X className="h-3 w-3" />}
                        </button>
                      </div>

                      <p className="text-xs font-semibold text-[#2B2D26] dark:text-text-primary leading-snug">
                        {item.topic}
                      </p>

                      <div className="flex flex-wrap items-center gap-1">
                        <span className="text-[10px] font-semibold text-[#6B705C] dark:text-text-secondary">
                          {item.status === 'completed' ? 'Complete' : 'Incomplete'}
                        </span>
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
    </Modal>
  );
}
