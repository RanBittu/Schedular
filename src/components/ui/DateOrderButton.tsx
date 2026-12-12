import { ArrowDown, ArrowUp } from 'lucide-react';

export function DateOrderButton({ newestFirst, onToggle }: { newestFirst: boolean; onToggle: () => void }) {
  const Icon = newestFirst ? ArrowDown : ArrowUp;
  return (
    <button
      type="button"
      onClick={onToggle}
      title={newestFirst ? 'Sort oldest first' : 'Sort newest first'}
      className="flex w-full items-center gap-1.5 whitespace-nowrap px-4 py-3.5 text-left uppercase tracking-wider hover:text-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2"
    >
      Date & Day
      <Icon size={14} aria-hidden="true" />
      <span className="sr-only">{newestFirst ? ' (newest first)' : ' (oldest first)'}</span>
    </button>
  );
}
