import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';
import { Button } from './Primitives';

interface FilterDropdownProps<Value extends string> {
  label: string;
  value: Value;
  options: readonly { value: Value; label: string }[];
  onChange: (value: Value) => void;
  className?: string;
  disabled?: boolean;
}

export function FilterDropdown<Value extends string>({
  label, value, options, onChange, className, disabled,
}: FilterDropdownProps<Value>) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  return (
    <div ref={root} className={cn('relative min-w-0', className)}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }}>
      <button ref={trigger} type="button" disabled={disabled} aria-expanded={open && !disabled} aria-controls={id}
        className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-border-subtle bg-bg-elevated px-3 text-left text-sm disabled:opacity-50"
        onClick={() => setOpen((previous) => !previous)}>
        <span className="shrink-0 text-xs font-semibold text-text-secondary">{label}</span>
        <span className="ml-auto truncate text-right font-semibold">{selected?.label}</span>
        <ChevronDown size={16} aria-hidden="true" className={cn('shrink-0 text-text-secondary', open && 'rotate-180')} />
      </button>
      <ul id={id} aria-label={label} hidden={!open || disabled}
        className="absolute inset-x-0 top-full z-10 mt-1 max-h-56 overflow-y-auto overscroll-contain rounded-xl border border-border-subtle bg-bg-card p-1 shadow-lg">
        {options.map((option) => (
          <li key={option.value}>
            <Button type="button" size="sm" variant="ghost" aria-pressed={option.value === value}
              className={cn('w-full justify-between rounded-lg text-left text-sm', option.value === value && 'bg-success-bg text-success-text')}
              onClick={() => {
                setOpen(false);
                trigger.current?.focus();
                onChange(option.value);
              }}>
              <span className="min-w-0 break-words">{option.label}</span>
              {option.value === value && <Check size={16} aria-hidden="true" className="shrink-0" />}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
