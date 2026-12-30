import { RequiredMark, Input } from '@/components/ui/Primitives';
import { splitDuration } from '@/services/focusTime';

export function DurationFields({ value, onChange, label = 'Session length', disabled }: {
  value: number; onChange: (seconds: number) => void; label?: string; disabled?: boolean;
}) {
  const parts = splitDuration(value);
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="mb-1 text-xs font-bold">{label}<RequiredMark /></legend>
      <div className="grid grid-cols-3 gap-2">
        {([{ unit: 'hours', label: 'Hours', scale: 3600, max: 99 }, { unit: 'minutes', label: 'Minutes', scale: 60, max: 59 }, { unit: 'seconds', label: 'Seconds', scale: 1, max: 59 }] as const).map(({ unit, label, scale, max }) => <label key={unit} className="min-w-0 text-xs font-semibold text-text-secondary">
          {label}<Input type="number" inputMode="numeric" min={0} max={max} step={1}
            value={parts[unit] || ''} placeholder="0" className="mt-1 block px-2 tabular-nums"
            onChange={(event) => {
              const next = Number(event.target.value);
              if (Number.isInteger(next)) onChange(value + (Math.min(max, Math.max(0, next)) - parts[unit]) * scale);
            }} />
        </label>)}
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1">
        {[15, 25, 45, 60].map(minutes => <button type="button" key={minutes} aria-pressed={value === minutes * 60}
          className="min-h-11 rounded-xl bg-bg-elevated text-sm font-semibold aria-pressed:bg-success-bg aria-pressed:text-success-text"
          onClick={() => onChange(minutes * 60)}>{minutes}m</button>)}
      </div>
      {!value && <p role="status" className="mt-1 text-xs text-danger-text">Enter at least one second.</p>}
    </fieldset>
  );
}
