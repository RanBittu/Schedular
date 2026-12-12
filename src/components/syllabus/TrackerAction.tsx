import type { ComponentProps } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/Primitives';

type TrackerActionProps = Omit<ComponentProps<typeof Button>, 'children'> & {
  icon: LucideIcon;
  label: string;
};

export function TrackerAction({ icon: Icon, label, className = '', variant = 'outline', ...props }: TrackerActionProps) {
  return <span className="tracker-action">
    <Button type="button" size="sm" variant={variant} className={`tracker-action-button ${className}`} aria-label={label} {...props}>
      <Icon size={18} aria-hidden="true" />
    </Button>
    <span className="tracker-action-label" aria-hidden="true">{label}</span>
  </span>;
}
