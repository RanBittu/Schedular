import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/utils/cn';

export function SectionHeading({ title, icon: Icon, detail, className, id }: {
  title: string;
  icon: LucideIcon;
  detail?: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <div className={cn('flex min-w-0 items-center gap-2.5', className)}>
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-success-bg text-success-text">
        <Icon size={17} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <h2 id={id} className="text-base font-bold">{title}</h2>
        {detail && <p className="text-xs text-text-secondary">{detail}</p>}
      </div>
    </div>
  );
}
