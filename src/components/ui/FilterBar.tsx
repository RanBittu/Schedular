import { useId, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal } from 'lucide-react';
import { Button, Card, Input } from './Primitives';
import { SectionHeading } from './SectionHeading';

export function FilterBar({ children }: { children: ReactNode }) {
  const headingId = useId();
  return (
    <Card role="group" aria-labelledby={headingId} className="space-y-3 p-4 sm:p-5">
      <SectionHeading id={headingId} title="Filters" icon={SlidersHorizontal} />
      <div className="flex flex-wrap items-end gap-3">{children}</div>
    </Card>
  );
}

export function FilterSearch({ value, onChange, placeholder }: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="block min-w-0 flex-[2_1_13rem] text-xs font-semibold text-text-secondary">
      Search
      <span className="relative mt-1.5 block">
        <Search aria-hidden="true" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
        <Input type="search" value={value} onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder} className="pl-9 font-medium" />
      </span>
    </label>
  );
}

export function FilterDate({ value, onChange, onShift }: {
  value: string;
  onChange: (value: string) => void;
  onShift: (offset: number) => void;
}) {
  return (
    <div className="min-w-0 flex-[1_1_13rem]">
      <span className="block text-xs font-semibold text-text-secondary">Date</span>
      <div className="mt-1.5 flex items-center rounded-xl border border-border-subtle bg-bg-main/60">
        <Button type="button" variant="ghost" size="sm" className="shrink-0 rounded-l-xl rounded-r-none px-2"
          aria-label="Previous day" onClick={() => onShift(-1)}><ChevronLeft aria-hidden="true" size={16} /></Button>
        <Input type="date" aria-label="Selected date" value={value} onChange={(event) => onChange(event.target.value)}
          className="border-none bg-transparent px-1 text-center font-semibold dark:bg-transparent" />
        <Button type="button" variant="ghost" size="sm" className="shrink-0 rounded-l-none rounded-r-xl px-2"
          aria-label="Next day" onClick={() => onShift(1)}><ChevronRight aria-hidden="true" size={16} /></Button>
      </div>
    </div>
  );
}
