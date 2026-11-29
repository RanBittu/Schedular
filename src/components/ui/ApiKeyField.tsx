import { useId, useState } from 'react';

export function ApiKeyField({ value, onChange, placeholder, label = 'API key', disabled }: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const hintId = `${id}-visibility`;
  const [visibility, setVisibility] = useState<'initial' | 'visible' | 'hidden'>('initial');
  const masked = visibility !== 'visible' && Boolean(value);
  const toggleVisibility = () => setVisibility((previous) => value && previous === 'visible' ? 'hidden' : 'visible');

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-sm font-semibold">{label}</label>
      <div className="mt-1 overflow-hidden rounded-xl border border-border-subtle bg-white focus-within:ring-2 focus-within:ring-accent-primary/30 dark:bg-bg-elevated">
        <input id={id} type="text" autoComplete="off" autoCapitalize="none" spellCheck={false}
          value={value} maxLength={3000} placeholder={placeholder} disabled={disabled}
          aria-describedby={hintId} aria-keyshortcuts="Alt+Enter"
          onChange={(event) => onChange(event.target.value)}
          onClick={toggleVisibility}
          onKeyDown={(event) => {
            if (event.altKey && event.key === 'Enter') {
              event.preventDefault();
              if (!event.repeat) toggleVisibility();
            }
          }}
          className={[
            'min-h-11 w-full bg-transparent px-3.5 text-base outline-none sm:text-sm',
            masked && 'cursor-pointer select-none blur-[5px]',
            visibility !== 'initial' && 'motion-safe:transition-[filter] motion-safe:duration-200 motion-safe:ease-in-out',
          ].filter(Boolean).join(' ')} />
      </div>
      <p id={hintId} className="mt-1 text-xs text-text-secondary">
        Click the field or press Alt+Enter to {masked ? 'show' : value ? 'hide' : 'show or hide'} the key.
      </p>
    </div>
  );
}
