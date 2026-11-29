import { useMemo, useState } from 'react';
import { ListFilter } from 'lucide-react';
import { STANDARD_SUBJECTS } from '@/utils/gradeUtils';
import { Input, Select } from '@/components/ui/Primitives';
import { cn } from '@/utils/cn';

interface SubjectSelectProps {
  value: string;
  onChange: (subject: string) => void;
  extraSubjects?: string[];
  className?: string;
  compact?: boolean;
  ariaLabel?: string;
}

const CUSTOM_SENTINEL = '__CUSTOM__';

export function SubjectSelect({
  value,
  onChange,
  extraSubjects = [],
  className,
  compact = false,
  ariaLabel,
}: SubjectSelectProps) {
  const options = useMemo(() => {
    const set = new Set<string>(STANDARD_SUBJECTS);
    extraSubjects.forEach((s) => {
      if (s.trim()) set.add(s.trim());
    });
    return [...set];
  }, [extraSubjects]);

  const isKnownOption = options.includes(value);
  const [customMode, setCustomMode] = useState(!isKnownOption && value.trim() !== '');

  if (customMode) {
    return (
      <div className={cn('flex items-center gap-1', className)}>
        <Input
          autoFocus
          aria-label={ariaLabel}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Type subject (e.g., IT-402)"
          className={cn(compact && 'py-1.5 px-2 text-xs')}
        />
        <button
          type="button"
          onClick={() => {
            setCustomMode(false);
            if (!options.includes(value)) {
              onChange(options[0]);
            }
          }}
          title="Choose from subject list"
          className="shrink-0 rounded-xl border border-[#E5DEC9] bg-white p-2 text-[#6B705C] hover:bg-[#FAEDCD] hover:text-[#2B2D26] dark:text-text-secondary dark:bg-bg-elevated dark:hover:bg-bg-card dark:border-border-subtle"
        >
          <ListFilter className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <Select
      aria-label={ariaLabel}
      value={isKnownOption ? value : CUSTOM_SENTINEL}
      onChange={(e) => {
        if (e.target.value === CUSTOM_SENTINEL) {
          setCustomMode(true);
          onChange('');
        } else {
          onChange(e.target.value);
        }
      }}
      className={cn(compact && 'py-1.5 px-2 text-xs', className)}
    >
      {options.map((subj) => (
        <option key={subj} value={subj}>
          {subj}
        </option>
      ))}
      <option value={CUSTOM_SENTINEL}>+ Custom Subject...</option>
    </Select>
  );
}
