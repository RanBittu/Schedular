import { Plus } from 'lucide-react';
import { formatShortDate, getDayName } from '@/utils/dateUtils';
import { cn } from '@/utils/cn';

interface WeekDayPickerProps {
  days: { iso: string; shortDay: string; isToday: boolean; items: unknown[] }[];
  selectedDate: string;
  onSelect: (date: string) => void;
  onAddSession: (date: string) => void;
}

export function WeekDayPicker({ days, selectedDate, onSelect, onAddSession }: WeekDayPickerProps) {
  return (
    <div role="group" aria-label="Choose a day" className="grid grid-cols-7 gap-1 xl:hidden">
      {days.map(({ iso, shortDay, isToday, items }) => (
        <button
          key={iso}
          type="button"
          aria-label={`${getDayName(iso)}, ${formatShortDate(iso)}. ${items.length ? `${items.length} scheduled` : 'Add session'}`}
          aria-current={isToday ? 'date' : undefined}
          aria-pressed={items.length ? iso === selectedDate : undefined}
          aria-haspopup={items.length ? undefined : 'dialog'}
          onClick={() => items.length ? onSelect(iso) : onAddSession(iso)}
          className={cn(
            'grid min-h-14 min-w-0 place-content-center justify-items-center gap-0.5 rounded-xl border text-xs focus-visible:outline-accent-primary',
            iso === selectedDate
              ? 'border-accent-primary bg-[#3A422E] text-white dark:bg-accent-primary dark:text-bg-main'
              : 'border-border-subtle bg-bg-elevated text-text-secondary',
            isToday && iso !== selectedDate && 'border-accent-primary text-text-primary',
          )}
        >
          <span className="text-[10px] font-semibold">{shortDay}</span>
          <span className="font-bold tabular-nums">{Number(iso.slice(8))}</span>
          <span aria-hidden="true" className="grid h-2 place-items-center">
            {items.length ? <span className="size-1 rounded-full bg-current" /> : <Plus size={8} />}
          </span>
        </button>
      ))}
    </div>
  );
}

export function EmptyWeekDayAction({ date, subject, onClick, className }: {
  date: string;
  subject: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button type="button" onClick={onClick} aria-haspopup="dialog"
      aria-label={`Add ${subject ? `${subject} session` : 'session'} on ${getDayName(date)}, ${formatShortDate(date)}`}
      className={cn('flex w-full min-w-0 flex-col items-start justify-between gap-2 rounded-2xl border border-border-subtle bg-bg-elevated p-3 text-left hover:border-accent-primary focus-visible:outline-accent-primary', className)}>
      <span className="text-sm font-bold">{getDayName(date)}, {formatShortDate(date)}</span>
      <span className="text-[11px] text-text-secondary">{subject ? `No ${subject} scheduled` : 'No sessions scheduled'}</span>
      <span className="inline-flex items-center gap-1 text-xs font-semibold"><Plus size={13} aria-hidden="true" />Add session</span>
    </button>
  );
}
