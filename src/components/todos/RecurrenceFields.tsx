import type { TodoRecurrence } from '@/types/scheduler';
import { repeatWeekdays } from '@/services/recurringTodos';
import { cn } from '@/utils/cn';
import { Select } from '@/components/ui/Primitives';

export function RecurrenceFields({ value, onChange, className, shortLabels = false }: {
  value?: TodoRecurrence;
  className?: string;
  shortLabels?: boolean;
  onChange: (rule?: TodoRecurrence) => void;
}) {
  return <div className={cn('min-w-0 space-y-2', className)}>
    <label className="block text-sm font-semibold">Repeat
      <Select className="mt-1" value={value?.kind ?? ''} onChange={(event) => {
        const kind = event.target.value as TodoRecurrence['kind'] | '';
        onChange(kind === 'custom' ? { kind, weekdays: [] } : kind ? { kind } : undefined);
      }}>
        <option value="">{shortLabels ? 'No repeat' : 'Does not repeat'}</option>
        <option value="daily">Daily</option>
        <option value="weekdays">Weekdays</option>
        <option value="weekly">Weekly</option>
        <option value="custom">{shortLabels ? 'Custom' : 'Custom weekdays'}</option>
      </Select>
    </label>
    {value?.kind === 'custom' && <fieldset>
      <legend className="text-xs font-semibold">Repeat on</legend>
      <div className="flex flex-wrap gap-x-3">
        {repeatWeekdays.map((day, index) => <label key={day} className="flex min-h-8 items-center gap-1 text-xs">
          <input type="checkbox" checked={value.weekdays.includes(index)} onChange={(event) => onChange({
            kind: 'custom',
            weekdays: event.target.checked ? [...value.weekdays, index] : value.weekdays.filter((entry) => entry !== index),
          })} />
          {day}
        </label>)}
      </div>
      {!value.weekdays.length && <p className="text-xs text-text-secondary">Choose at least one day.</p>}
    </fieldset>}
  </div>;
}
