import { Badge, Select } from '@/components/ui/Primitives';
import { revisionReadiness } from '@/services/revision';
import { useScheduler } from '@/store/SchedulerContext';

export function RevisionTestLink({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { revisionPlans } = useScheduler();
  const options = revisionPlans.filter((plan) => !plan.archived || plan.id === value);
  if (!options.length) return null;
  return <label className="block text-sm font-semibold">Revision plan
    <Select aria-label="Revision plan" className="mt-1" value={options.some(({ id }) => id === value) ? value : ''} onChange={(event) => onChange(event.target.value)}>
      <option value="">No linked plan</option>
      {options.map(({ id, name, archived }) => <option key={id} value={id}>{name}{archived ? ' (archived)' : ''}</option>)}
    </Select>
  </label>;
}

export function RevisionTestReadiness({ planId }: { planId?: string }) {
  const { revisionPlans, revisionItems } = useScheduler();
  const plan = revisionPlans.find(({ id }) => id === planId);
  if (!plan) return null;
  const readiness = revisionReadiness(revisionItems.filter((item) => item.planId === plan.id));
  return <div className="mt-1"><Badge tone="sage" title={plan.name} className="whitespace-normal">{readiness}% revision ready</Badge></div>;
}
