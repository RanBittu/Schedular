import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { EllipsisVertical } from 'lucide-react';

export function QuickActions({ children, onOpen, revealCount = 0 }: {
  children: ReactNode;
  onOpen?: () => void;
  revealCount?: number;
}) {
  const id = useId();
  const container = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (revealCount) {
      setOpen(true);
      toggle.current?.focus();
    }
  }, [revealCount]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const close = () => {
    setOpen(false);
    toggle.current?.focus();
  };

  return (
    <div ref={container} className="relative ml-auto shrink-0"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          event.stopPropagation();
          close();
        }
      }}>
      <button ref={toggle} type="button" aria-label="Quick Actions" title="Quick Actions"
        className="quick-actions-toggle grid size-11 place-items-center rounded-full border border-border-subtle bg-bg-card text-text-primary hover:bg-bg-elevated focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
        aria-expanded={open} aria-controls={id} onClick={() => {
          if (!open) onOpen?.();
          setOpen(!open);
        }}>
        <EllipsisVertical size={22} aria-hidden="true" />
      </button>
      <div id={id} data-open={open}
        className="quick-actions-content absolute right-0 top-full z-30 mt-2 max-h-[60dvh] w-64 overflow-y-auto max-w-[calc(100vw-2rem)] rounded-2xl border border-border-subtle bg-bg-card p-2 shadow-xl"
        onClick={(event) => {
          const target = event.target;
          if (open && target instanceof Element &&
            target.closest('button:not(:disabled), a[href]') && !target.closest('[data-keep-actions-open]')) close();
        }}>
        <div className="quick-actions-items">{children}</div>
      </div>
    </div>
  );
}
