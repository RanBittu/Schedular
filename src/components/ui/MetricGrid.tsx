import type { ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '@/utils/cn';

export function MetricGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('grid grid-cols-2 gap-3 lg:grid-cols-4', className)}>{children}</div>;
}

export function MetricTile({ label, value, detail, onClick, className, valueClassName, active }: {
  label: string; value: ReactNode; detail?: ReactNode; onClick?: () => void;
  className?: string; valueClassName?: string; active?: boolean;
}) {
  const classes = cn(
    'relative flex min-w-0 flex-col items-start rounded-[20px] border border-border-subtle bg-bg-card p-3.5 text-left shadow-card sm:p-5',
    onClick && 'hover:border-accent-primary',
    active && 'border-accent-primary',
    className,
  );
  const content = <>
    <span className={cn('block w-full truncate text-[11px] font-semibold tracking-tight sm:text-sm', onClick && 'pr-4 sm:pr-8')} title={label}>{label}</span>
    {onClick && <span aria-hidden="true" className="absolute right-3 top-3 grid size-5 place-items-center rounded-full sm:right-4 sm:top-4 sm:size-7 sm:border sm:border-border-subtle">
      <ArrowUpRight size={15} />
    </span>}
    <span className={cn('mt-2 block max-w-full truncate text-3xl font-extrabold leading-none tracking-tight sm:text-4xl', valueClassName)}
      title={typeof value === 'string' ? value : undefined}>{value}</span>
    {detail && <span className="mt-2 block max-w-full truncate text-[11px] sm:text-xs">{detail}</span>}
  </>;
  return onClick
    ? <button type="button" onClick={onClick} aria-pressed={active} className={classes}>{content}</button>
    : <div className={classes}>{content}</div>;
}
