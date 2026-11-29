import { useId, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

export function QuickActions({ children }: { children: ReactNode }) {
  const id = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  const close = () => {
    setOpen(false);
    toggle.current?.focus();
  };

  return (
    <div className="quick-actions min-w-0 max-md:w-full" data-open={open}
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') { event.stopPropagation(); close(); }
      }}>
      <div className="md:hidden">
        <button ref={toggle} type="button"
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border-subtle bg-bg-card px-3.5 text-sm font-semibold text-text-primary hover:bg-bg-elevated"
          aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          Quick Actions <ChevronDown size={16} aria-hidden="true"
            className={open ? 'rotate-180 transition-transform' : 'transition-transform'} />
        </button>
      </div>
      <div id={id} className="quick-actions-content" onClick={(event) => {
        const target = event.target;
        if (open && target instanceof Element &&
          target.closest('button:not(:disabled), a[href]') && !target.closest('[data-keep-actions-open]')) close();
      }}>
        <div className="quick-actions-items">{children}</div>
      </div>
    </div>
  );
}
