import { BookOpen, BriefcaseBusiness, Leaf, Shapes } from 'lucide-react';
import { useId } from 'react';
import { RequiredMark } from '@/components/ui/Primitives';
import { workspaceModes } from '@/services/workspaceModes';
import type { UseCase } from '@/types/scheduler';

const icons = { study: BookOpen, work: BriefcaseBusiness, personal: Leaf, custom: Shapes };
const modes: UseCase[] = ['study', 'work', 'personal', 'custom'];

export function WorkspaceModePicker({ value, onChange }: { value: UseCase; onChange: (mode: UseCase) => void }) {
  const group = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-3 text-sm font-bold">What will you use Scheduler.ai for?<RequiredMark /></legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {modes.map((mode, index) => {
          const Icon = icons[mode];
          const { label, description } = workspaceModes[mode];
          return <label key={mode} className="mode-card" style={{ animationDelay: `${index * 45}ms` }}>
            <input className="sr-only" type="radio" name={group} required checked={mode === value} onChange={() => onChange(mode)} />
            <Icon size={21} className="mode-card-icon" />
            <span><strong className="block text-sm">{label}</strong><span className="mt-0.5 block text-xs text-text-secondary">{description}</span></span>
          </label>;
        })}
      </div>
    </fieldset>
  );
}
