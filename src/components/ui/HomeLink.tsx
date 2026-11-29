import { ArrowLeft } from 'lucide-react';

export function HomeLink() {
  return (
    <a href="/" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border-subtle bg-bg-elevated px-4 py-2 text-sm font-medium text-text-primary transition-colors hover:bg-success-bg">
      <ArrowLeft size={16} aria-hidden="true" />
      Back to home
    </a>
  );
}
