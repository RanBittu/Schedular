import { ArrowDownWideNarrow, ArrowUpWideNarrow } from 'lucide-react';
import { Button } from './Primitives';

export function DateOrderButton({ newestFirst, onToggle }: { newestFirst: boolean; onToggle: () => void }) {
  const Icon = newestFirst ? ArrowDownWideNarrow : ArrowUpWideNarrow;
  return (
    <Button type="button" size="sm" variant="outline" onClick={onToggle} title="Reverse date order">
      <Icon size={16} aria-hidden="true" />{newestFirst ? 'Newest first' : 'Oldest first'}
    </Button>
  );
}
