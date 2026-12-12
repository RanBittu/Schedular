import type { ReactNode } from 'react';
import { ArrowUpRight, type LucideIcon } from 'lucide-react';
import { cn } from '@/utils/cn';

export function MetricGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4', className)}>{children}</div>;
}

const tones = {
  neutral: { icon: 'bg-bg-elevated text-text-primary', value: 'text-text-primary' },
  success: { icon: 'bg-success-bg text-success-text', value: 'text-success-text' },
  attention: { icon: 'bg-holiday-bg text-holiday-text', value: 'text-holiday-text' },
  danger: { icon: 'bg-danger-bg text-danger-text', value: 'text-danger-text' },
};

export function MetricTile({ label, value, detail, icon: Icon, tone = 'neutral', onClick, className, valueClassName }: {
  label: string; value: ReactNode; icon: LucideIcon; tone?: keyof typeof tones; detail?: ReactNode; onClick?: () => void;
  className?: string; valueClassName?: string;
}) {
  const palette = tones[tone];
  const classes = cn(
    'mobile-glass-card flex min-w-0 flex-col items-start rounded-[20px] border border-border-subtle bg-bg-card p-3 text-left shadow-card sm:p-4',
    onClick && 'transition-colors hover:border-accent-primary focus-visible:outline-accent-primary',
    className,
  );
  const content = <>
    <span className="flex w-full items-center justify-between gap-2">
      <span className={cn('grid size-8 place-items-center rounded-lg', palette.icon)}><Icon size={16} aria-hidden="true" /></span>
      {onClick && <ArrowUpRight size={16} aria-hidden="true" className="shrink-0 text-text-secondary" />}
    </span>
    <span className="mt-2.5 text-xs font-semibold leading-tight text-text-secondary sm:text-sm">{label}</span>
    <span className={cn('mt-1 max-w-full break-words text-2xl font-extrabold leading-tight tracking-tight tabular-nums sm:text-3xl', palette.value, valueClassName)}>{value}</span>
    {detail && <span className="mt-2 max-w-full break-words text-xs text-text-secondary">{detail}</span>}
  </>;
  return onClick
    ? <button type="button" onClick={onClick} className={classes}>{content}</button>
    : <div className={classes}>{content}</div>;
}
