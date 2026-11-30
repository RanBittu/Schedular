import { useId, useState, type ComponentProps } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Button, Input } from './Primitives';
import { cn } from '@/utils/cn';

export function SecretField({ label, password = false, id: inputId, className, onBlur, ...props }: Omit<ComponentProps<typeof Input>, 'type'> & {
  label: string; password?: boolean;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const toggle = () => setVisible((value) => !value);
  const hintId = `${id}-visibility`;

  return <div className={cn('min-w-0', className)}>
    <label htmlFor={inputId ?? id} className="block text-sm font-semibold">{label}</label>
    <div className="relative mt-1" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setVisible(false);
    }}>
      <Input {...props} id={inputId ?? id} type={password && !visible ? 'password' : 'text'}
        className={cn('secret-input text-base sm:text-sm', !visible && 'secret-input-masked')}
        aria-describedby={hintId} aria-keyshortcuts="Alt+Enter" autoCapitalize="none" spellCheck={false}
        onBlur={onBlur}
        onClick={() => {
          if (window.matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)').matches) {
            toggle();
          }
        }}
        onKeyDown={(event) => {
          if (event.altKey && event.key === 'Enter') {
            event.preventDefault();
            if (!event.repeat) toggle();
          }
        }} />
      <Button className="secret-toggle absolute inset-y-0 right-0" size="sm" variant="ghost" type="button"
        disabled={props.disabled} aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
        onMouseDown={(event) => event.preventDefault()} onClick={toggle}>
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </Button>
    </div>
    <p id={hintId} className="secret-hint mt-1 text-xs text-text-secondary">
      Click the field or press Alt+Enter (Option+Return on macOS) to {visible ? 'hide' : 'show'}.
    </p>
  </div>;
}
