import { formatShortDate, getDayName } from '@/utils/dateUtils';
import { cn } from '@/utils/cn';

interface WeekDayPickerProps {
  days: { iso: string; shortDay: string; isToday: boolean; items: unknown[] }[];
  selectedDate: string;
  onSelect: (date: string) => void;
}

export function WeekDayPicker({ days, selectedDate, onSelect }: WeekDayPickerProps) {
  return (
    <div role="group" aria-label="Choose a day" className="grid grid-cols-7 gap-1 xl:hidden">
      {days.map(({ iso, shortDay, isToday, items }) => (
        <button
          key={iso}
          type="button"
          aria-label={`${getDayName(iso)}, ${formatShortDate(iso)}. ${items.length} scheduled`}
          aria-current={isToday ? 'date' : undefined}
          aria-pressed={iso === selectedDate}
          onClick={() => onSelect(iso)}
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
          <span aria-hidden="true" className={cn('size-1 rounded-full', items.length > 0 && 'bg-current')} />
        </button>
      ))}
    </div>
  );
}
