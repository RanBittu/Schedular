import { Button } from './Primitives';
import { cn } from '@/utils/cn';

export function StatisticsPeriodPicker<Period extends string>({ label, value, options, onChange, className }: {
  label: string;
  value: Period;
  options: readonly { value: Period; label: string }[];
  onChange: (period: Period) => void;
  className?: string;
}) {
  return <div role="group" aria-label={label}
    className={cn('inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-border-subtle bg-bg-main/60 p-1', className)}>
    {options.map((option) => <Button type="button" size="sm" key={option.value}
      variant={option.value === value ? 'primary' : 'ghost'} aria-pressed={option.value === value}
      className="rounded-lg px-2.5" onClick={() => onChange(option.value)}>
      {option.label}
    </Button>)}
  </div>;
}
