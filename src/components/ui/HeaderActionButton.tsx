import type { ComponentProps } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Button } from './Primitives';
import { cn } from '@/utils/cn';

export function HeaderActionButton({ icon: Icon, label, className, ...props }: {
  icon: LucideIcon;
  label: string;
} & Pick<ComponentProps<typeof Button>, 'onClick' | 'disabled' | 'variant' | 'className'>) {
  return (
    <Button type="button" size="sm" variant="outline" {...props} aria-label={label} title={label}
      className={cn('shrink-0 text-center leading-tight max-lg:size-11 max-lg:p-0', className)}>
      <Icon size={18} aria-hidden="true" className="lg:hidden" />
      <span className="hidden lg:inline">{label}</span>
    </Button>
  );
}
