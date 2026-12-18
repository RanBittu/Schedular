import { useState } from 'react';
import { ListFilter } from 'lucide-react';
import { Input, Select } from '@/components/ui/Primitives';
import { useScheduler } from '@/store/SchedulerContext';
import { subjectKey } from '@/services/subjectCategories';
import { cn } from '@/utils/cn';

const customOption = '__scheduler_custom_subject__';

export function SubjectSelect({ id, value, onChange, className, compact = false, ariaLabel, required, placeholder, extraSubjects = [] }: {
  id?: string; value: string; onChange: (subject: string) => void; className?: string; compact?: boolean; ariaLabel?: string; required?: boolean; placeholder?: string; extraSubjects?: string[];
}) {
  const { categories, subjectOptions, workspaceLabels } = useScheduler();
  const options = [...new Set([...subjectOptions, ...extraSubjects.filter((name) =>
    !categories.some((item) => !item.active && subjectKey(item.name) === subjectKey(name)) || name === value)])];
  const [customMode, setCustomMode] = useState(Boolean(value && !options.includes(value)));
  const noun = workspaceLabels.category.toLowerCase();
  const label = ariaLabel ?? workspaceLabels.category;

  if (customMode) {
    return (
      <div className={cn('flex items-center gap-1', className)}>
        <Input id={id} autoFocus aria-label={id ? undefined : label} required={required} value={value} maxLength={100}
          onChange={(event) => onChange(event.target.value)} placeholder={`Type a ${noun}`}
          className={cn(compact && 'px-2 py-1.5 text-xs')} />
        <button type="button" aria-label={`Choose from ${noun} list`}
          onClick={() => {
            setCustomMode(false);
            if (!subjectOptions.includes(value)) onChange(subjectOptions[0] ?? '');
          }}
          className="grid size-11 shrink-0 place-items-center rounded-xl border border-border-subtle bg-bg-elevated hover:bg-bg-card">
          <ListFilter size={16} />
        </button>
      </div>
    );
  }

  return (
    <Select id={id} aria-label={id ? undefined : label} required={required} value={options.includes(value) ? `category:${value}` : ''} onChange={(event) => {
      const next = event.target.value;
      if (next === customOption) { setCustomMode(true); onChange(''); }
      else onChange(next.slice(9));
    }} className={cn(compact && 'px-2 py-1.5 text-xs', className)}>
      <option value="">{placeholder ?? (required ? `Choose a ${noun}` : 'Uncategorized')}</option>
      {options.map((name) => <option key={name} value={`category:${name}`}>{name}</option>)}
      <option value={customOption}>+ Custom {noun}</option>
    </Select>
  );
}
