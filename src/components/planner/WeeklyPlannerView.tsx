import { SessionEditor } from '@/components/ui/EntryEditors';
import { Pencil } from 'lucide-react';
import { FilterDropdown } from '@/components/ui/FilterDropdown';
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
import { EmptyWeekDayAction, WeekDayPicker } from './WeekDayPicker';

interface WeeklyPlannerModalProps {
  open: boolean;
  onClose: () => void;
  onAddSession: (date: string, subject: string) => void;
}

export function WeeklyPlannerModal({ open, onClose, onAddSession }: WeeklyPlannerModalProps) {
  const { studentStudyDays, toggleTaskStatus, setActiveView, today: todayIso, subjectOptions, subjectStyle, workspaceLabels } = useScheduler();

  const [editingId, setEditingId] = useState<string>();
  const editing = studentStudyDays.find(({ id }) => id === editingId);
  const [selected, setSelectedSubject] = useState('');
  const [weekOffset, setWeekOffset] = useState(0);
  const [daySelection, setDaySelection] = useState('');

  const weekDates = useMemo(() => {
    const anchor = addDays(new Date(`${todayIso}T00:00:00`), weekOffset * 7);
    return getWeekDates(anchor);
  }, [todayIso, weekOffset]);

  const selectedSubject = subjectOptions.includes(selected) ? selected :
    subjectOptions.find((subject) => studentStudyDays.some((item) =>
      weekDates.includes(item.date) && subjectKey(item.subject) === subjectKey(subject))) ?? subjectOptions[0] ?? '';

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

  const selectedDate = weekDates.includes(daySelection) ? daySelection : weekOffset === 0 ? todayIso : weekDates[0];

  const weekSummary = useMemo(() => {
    const all = weekColumns.flatMap((c) => c.items);
    const completed = all.filter((i) => i.status === 'completed').length;
    const incomplete = all.filter((i) => i.status === 'incomplete').length;
    const tests = all.filter((i) => i.isTest).length;
    return { total: all.length, completed, incomplete, tests };
  }, [weekColumns]);


  return (
    <>
    <Modal
      open={open}
      onClose={onClose}
      title="Weekly Planner"
      subtitle="Choose a category to review its weekly schedule."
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
                {selectedSubject && <><span className="font-semibold text-text-primary">{selectedSubject}</span> · </>}
                {weekSummary.total} {weekSummary.total === 1 ? 'session' : 'sessions'},{' '}
                {weekSummary.completed} completed, {weekSummary.tests} {workspaceLabels.review.toLowerCase()} entries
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

        {subjectOptions.length > 0 && <FilterDropdown className="xl:hidden" label={workspaceLabels.category}
          value={selectedSubject} onChange={setSelectedSubject}
          options={subjectOptions.map((subj) => ({ value: subj, label: subj }))} />}
        {subjectOptions.length > 0 && <div className="hidden flex-wrap items-center gap-1.5 xl:flex border-t border-[#EDE6D0] dark:border-border-subtle pt-3">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B705C] dark:text-text-secondary mr-1">
            {workspaceLabels.category}
          </span>
          {subjectOptions.map((subj) => {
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
                {subj}
              </button>
            );
          })}
        </div>}
      </Card>

      <WeekDayPicker days={weekColumns} selectedDate={selectedDate} onSelect={setDaySelection}
        onAddSession={(date) => onAddSession(date, selectedSubject)} />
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
              'p-3.5 min-w-0 flex-col xl:flex xl:min-h-[220px]',
              col.iso === selectedDate ? 'flex' : 'hidden',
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
                          'inline-flex items-center min-w-0 gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold',
                          subjStyle.bg,
                          subjStyle.text
                        )}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: subjStyle.dot }}
                        />
                        <span className="min-w-0 break-words">{item.subject || 'Uncategorized'}</span>
                      </span>

                      <button
                        type="button"
                        onClick={() => toggleTaskStatus(item.id, item.status === 'completed' ? 'incomplete' : 'completed')}
                        aria-label={`Mark ${item.topic} ${item.status === 'completed' ? 'incomplete' : 'complete'}`}
                        className={cn(
                          'flex size-11 xl:size-8 shrink-0 items-center justify-center rounded-full border',
                          item.status === 'completed'
                            ? 'border-[#5F6B4E] bg-[#3A422E] text-[#FEFAE0] dark:border-success-text dark:bg-success-bg dark:text-success-text'
                            : 'border-[#C86D51] bg-[#C86D51] text-[#FEFAE0] dark:border-danger-text dark:bg-danger-bg dark:text-danger-text'
                        )}
                      >
                        {item.status === 'completed' && <Check className="h-3 w-3" />}
                        {item.status !== 'completed' && <X className="h-3 w-3" />}
                      </button>
                    </div>

                    <p className="break-words text-sm font-semibold leading-snug xl:text-xs">
                      {item.topic}
                    </p>

                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[10px] font-semibold text-[#6B705C] dark:text-text-secondary">
                        {item.status === 'completed' ? 'Complete' : 'Incomplete'}
                      </span>
                      <Button size="sm" variant="ghost" aria-label={`Edit ${item.topic}`} onClick={() => setEditingId(item.id)}><Pencil size={14} /></Button>
                    </div>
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
    {open && editing && <SessionEditor key={editing.id} item={editing} onClose={() => setEditingId(undefined)} />}
    </>
  );
}
