import { useId } from 'react';
import type { PlannerMode } from '@/types/scheduler';

const MODES = [
  { id: 'planner', label: 'Daily Planner', description: 'Schedule subjects, chapters, and tests.' },
  { id: 'todos', label: 'To-Do List', description: 'Track daily tasks and revision.' },
] as const;

export function PlannerModePicker({ value, onChange }: {
  value: PlannerMode[];
  onChange: (modes: PlannerMode[]) => void;
}) {
  const errorId = useId();
  return (
    <fieldset className="min-w-0" aria-describedby={value.length ? undefined : errorId}>
      <legend className="mb-2 text-xs font-bold">Planner modes</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {MODES.map(({ id, label, description }) => {
          const checked = value.includes(id);
          return (
            <label key={id} className={`flex min-h-11 cursor-pointer gap-3 rounded-xl border p-3 focus-within:ring-2 focus-within:ring-accent-primary/30 ${checked ? "border-accent-primary bg-success-bg" : "border-border-subtle bg-bg-card"}`}>
              <input
                type="checkbox"
                checked={checked}
                className="mt-1 accent-accent-primary"
                onChange={() => onChange(checked ? value.filter((mode) => mode !== id) : [...value, id])}
              />
              <span className="text-sm text-text-primary">
                <span className="block font-semibold">{label}</span>
                <span className="block text-xs text-text-secondary">{description}</span>
              </span>
            </label>
          );
        })}
      </div>
      {!value.length && <p id={errorId} role="alert" className="mt-2 text-sm text-danger-text">Select at least one planner mode.</p>}
    </fieldset>
  );
}
