import { FilterDropdown } from '@/components/ui/FilterDropdown';
import { Plus } from 'lucide-react';
import { formatShortDate, getDayName, getShortDayName } from '@/utils/dateUtils';
import { cn } from '@/utils/cn';

interface WeekDayPickerProps {
  days: { iso: string; isToday: boolean; items: unknown[] }[];
  selectedDate: string;
  onSelect: (date: string) => void;
}

export function WeekDayPicker({ days, selectedDate, onSelect }: WeekDayPickerProps) {
  const options = days.map(({ iso, isToday, items }) => ({
    value: iso,
    label: `${isToday ? 'Today · ' : ''}${getDayName(iso)}, ${formatShortDate(iso)} · ${items.length ? `${items.length} scheduled` : 'No sessions'}`,
  }));

  return (
    <>
      <div role="group" aria-label="Day of the week" className="grid w-full grid-cols-[repeat(auto-fit,minmax(44px,1fr))] gap-0.5 min-[400px]:gap-1 sm:grid-cols-7 sm:gap-2 lg:hidden">
        {days.map(({ iso, isToday, items }, index) => (
          <button key={iso} type="button" aria-label={options[index].label}
            aria-pressed={iso === selectedDate} aria-current={isToday ? 'date' : undefined}
            onClick={() => onSelect(iso)}
            className={cn(
              'grid min-h-14 min-w-0 content-center justify-items-center gap-0.5 rounded-xl border px-0.5 py-1.5 leading-tight sm:rounded-2xl',
              iso === selectedDate
                ? 'border-accent-primary bg-accent-primary text-ink'
                : 'bg-bg-elevated text-text-primary hover:bg-bg-card',
              iso !== selectedDate && (isToday ? 'border-accent-primary' : 'border-border-subtle'),
            )}>
            <span className="text-[10px] font-semibold sm:text-xs">{getShortDayName(iso)}</span>
            <span className="text-sm font-bold tabular-nums sm:text-base">{Number(iso.slice(8, 10))}</span>
            <span aria-hidden="true" className={cn('mt-0.5 size-1 rounded-full bg-current', !items.length && 'invisible')} />
          </button>
        ))}
      </div>
      <FilterDropdown className="hidden flex-[1_1_12rem] sm:max-w-xs lg:block xl:hidden" label="Day"
        value={selectedDate} onChange={onSelect} options={options} />
    </>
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
