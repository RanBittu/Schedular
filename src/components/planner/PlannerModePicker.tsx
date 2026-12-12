import { useId } from 'react';
import { RequiredMark } from '@/components/ui/Primitives';
import { workspaceModes } from '@/services/workspaceModes';
import type { PlannerMode, UseCase } from '@/types/scheduler';

const MODES = [
  { id: 'planner', label: 'Daily Planner', description: 'Schedule subjects, chapters, and tests.' },
  { id: 'todos', label: 'To-do List', description: 'Track daily tasks and revision.' },
] as const;

export function PlannerModePicker({ value, onChange, useCase = 'study' }: {
  value: PlannerMode[];
  useCase?: UseCase;
  onChange: (modes: PlannerMode[]) => void;
}) {
  const errorId = useId();
  const labels = workspaceModes[useCase];
  return (
    <fieldset className="min-w-0" aria-describedby={value.length ? undefined : errorId}>
      <legend className="mb-2 text-xs font-bold">Planner modes<RequiredMark /></legend>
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
                <span className="block font-semibold">{useCase === 'study' ? label : labels[id]}</span>
                <span className="block text-xs text-text-secondary">{useCase === 'study' ? description : id === 'planner' ? `Schedule ${labels.topics.toLowerCase()} across your week.` : 'Plan and check off daily tasks.'}</span>
              </span>
            </label>
          );
        })}
      </div>
      {!value.length && <p id={errorId} role="alert" className="mt-2 text-sm text-danger-text">Select at least one planner mode.</p>}
    </fieldset>
  );
}
