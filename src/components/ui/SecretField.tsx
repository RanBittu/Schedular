import { useId, useState, type ComponentProps } from 'react';
import { RequiredMark } from './Primitives';
import { cn } from '@/utils/cn';

export function SecretField({ label, id: inputId, className, onBlur, onClick, onKeyDown, 'aria-describedby': describedBy, ...props }: Omit<ComponentProps<'input'>, 'type'> & {
  label: string;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const toggle = () => setVisible((value) => !value);
  const hintId = `${id}-visibility`;

  return <div className={cn('min-w-0', className)}>
    <label htmlFor={inputId ?? id} className="block text-sm font-semibold">{label}{props.required && <RequiredMark />}</label>
    <div className="mt-1 overflow-hidden rounded-xl border border-border-subtle bg-white focus-within:border-accent-primary focus-within:ring-2 focus-within:ring-accent-primary/30 dark:bg-bg-elevated">
      <input {...props} id={inputId ?? id} type="text" placeholder={props.placeholder || ' '}
        className={cn('min-h-[42px] w-full min-w-0 bg-transparent px-3.5 py-2 text-base focus-visible:outline-none sm:text-sm', !visible && 'secret-input-masked')}
        aria-describedby={describedBy ? `${describedBy} ${hintId}` : hintId} aria-keyshortcuts="Alt+Enter"
        autoComplete={props.autoComplete ?? 'off'} autoCapitalize="none" autoCorrect="off" spellCheck={false}
        onBlur={(event) => {
          setVisible(false);
          onBlur?.(event);
        }}
        onClick={(event) => {
          onClick?.(event);
          if (!event.defaultPrevented) toggle();
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (!event.defaultPrevented && event.altKey && event.key === 'Enter') {
            event.preventDefault();
            if (!event.repeat) toggle();
          }
        }} />
    </div>
    <p id={hintId} className="mt-1 text-xs text-text-secondary">
      Click or tap the field<span className="hidden lg:inline">, or press Alt+Enter (Option+Return on macOS)</span> to {visible ? 'hide' : 'show'}.
    </p>
  </div>;
}
