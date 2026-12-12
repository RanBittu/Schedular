import { ChevronDown } from 'lucide-react';
import { Select } from './Primitives';
import { cn } from '@/utils/cn';

interface FilterDropdownProps<Value extends string> {
  label: string;
  value: Value;
  options: readonly { value: Value; label: string }[];
  onChange: (value: Value) => void;
  className?: string;
  disabled?: boolean;
  inlineOnMobile?: boolean;
}

export function FilterDropdown<Value extends string>({
  label, value, options, onChange, className, disabled, inlineOnMobile,
}: FilterDropdownProps<Value>) {
  return (
    <label className={cn('relative block min-w-0 text-xs font-semibold text-text-secondary',
      inlineOnMobile && 'max-lg:flex max-lg:w-full max-lg:items-center max-lg:gap-2 max-lg:rounded-xl max-lg:border max-lg:border-border-subtle max-lg:bg-bg-elevated',
      className)}>
      <span className={inlineOnMobile ? 'max-lg:pl-3 max-lg:text-sm max-lg:text-text-primary' : undefined}>{label}</span>
      <Select className={cn('mt-1.5 font-medium', inlineOnMobile &&
        'max-lg:mt-0 max-lg:flex-1 max-lg:appearance-none max-lg:truncate max-lg:border-transparent max-lg:bg-transparent max-lg:pl-1 max-lg:pr-9 max-lg:text-right max-lg:text-sm max-lg:font-bold dark:max-lg:border-transparent dark:max-lg:bg-transparent')}
        aria-label={label} value={value} disabled={disabled}
        onChange={(event) => {
          const option = options.find(({ value }) => value === event.target.value);
          if (option) onChange(option.value);
        }}>
        {options.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
      </Select>
      {inlineOnMobile && <ChevronDown size={16} aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-text-primary lg:hidden" />}
    </label>
  );
}
