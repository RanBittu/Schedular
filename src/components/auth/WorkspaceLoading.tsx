import type { ReactNode } from 'react';
import { Button, Card } from '@/components/ui/Primitives';

export const connectionTimeoutMs = 11_000;

export function WorkspaceLoading({ error, retry, children }: {
  error?: string; retry?: () => void; children?: ReactNode;
}) {
  return (
    <div className="mobile-app workspace-loading grid min-h-dvh place-items-center p-4">
      {error ? (
        <Card className="w-full max-w-md space-y-4 p-5">
          <h1 className="text-xl font-bold">Couldn’t connect</h1>
          <p role="alert" className="break-words text-sm text-text-secondary">{error}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={retry}>Retry</Button>
            {children}
          </div>
        </Card>
      ) : (
        <div role="status" aria-label="Loading Scheduler.ai"
          className="size-10 animate-spin rounded-full border-[3px] border-[#ccd5ae]/50 border-t-[#d4a373] motion-reduce:animate-none" />
      )}
    </div>
  );
}
