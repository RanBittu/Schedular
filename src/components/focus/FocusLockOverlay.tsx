import { useLayoutEffect, useRef, useState } from 'react';
import { AlertTriangle, Lock, Pause, Play, ShieldCheck } from 'lucide-react';
import { Button, Modal } from '@/components/ui/Primitives';
import { GIVE_UP_REASONS } from '@/services/pwaFocusLock';
import type { FocusLockMode } from '@/types/scheduler';
import { cn } from '@/utils/cn';
import { HoldToGiveUpButton } from './HoldToGiveUpButton';

interface FocusLockOverlayProps {
  grace: number;
  noPause: boolean;
  cycleLabel?: string;
  subject: string;
  subtitle?: string;
  lockMode: FocusLockMode;
  avoidedDistractions: string[];
  distractionCount: number;
  awaySeconds: number;
  warning?: string;
  formattedTime: string;
  progress: number;
  running: boolean;
  giveUpOpen: boolean;
  onTogglePause: () => void;
  onOpenGiveUp: () => void;
  onCancelGiveUp: () => void;
  onConfirmGiveUp: (reason: string) => void;
}

/**
 * Full-viewport immersive Focus Lock screen for installed Mobile PWAs.
 */
export function FocusLockOverlay({
  grace, noPause, cycleLabel, subject,
  subtitle,
  lockMode,
  avoidedDistractions,
  distractionCount,
  awaySeconds,
  warning,
  formattedTime,
  progress,
  running,
  giveUpOpen,
  onTogglePause,
  onOpenGiveUp,
  onCancelGiveUp,
  onConfirmGiveUp,
}: FocusLockOverlayProps) {
  const [reason, setReason] = useState<string>(GIVE_UP_REASONS[0]);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-label="Strict Focus Lock active"
      onCancel={(event) => event.preventDefault()}
      className="fixed inset-0 m-0 !mt-0 flex h-full max-h-none w-full max-w-none flex-col justify-between overflow-y-auto overscroll-contain bg-bg-main text-text-primary pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]"
    >
      <header className="mx-auto flex w-full max-w-md flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-success-bg px-3 py-1 text-xs font-bold text-success-text">
          {lockMode === 'strict' ? <Lock size={13} aria-hidden="true" /> : <ShieldCheck size={13} aria-hidden="true" />}
          {lockMode === 'strict' ? `Strict · ${grace}s grace` : 'Accountability Lock'}
        </span>
        <span className="rounded-full border border-border-subtle bg-bg-card px-3 py-1 text-xs font-semibold tabular-nums text-text-secondary">
          {distractionCount} {distractionCount === 1 ? 'switch' : 'switches'}
          {awaySeconds > 0 ? ` · ${awaySeconds}s away` : ''}
        </span>
      </header>

      <div className="mx-auto my-auto flex w-full max-w-md flex-col items-center py-4 text-center [overflow-wrap:anywhere]">
        <p className="text-xs font-bold uppercase tracking-widest text-text-secondary">
          {subject || 'Uncategorized'}
        </p>
        {subtitle && <p className="mt-0.5 text-sm font-semibold text-text-primary">{subtitle}</p>}

        {cycleLabel && <p className="mt-1 text-sm font-bold">{cycleLabel}</p>}
        {warning && (
          <div
            role="alert"
            className="mt-3 flex w-full items-start gap-2 rounded-2xl border border-danger-text/30 bg-danger-bg px-3.5 py-2.5 text-left text-xs font-semibold text-danger-text"
          >
            <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{warning}</span>
          </div>
        )}

        <div
          className="mt-5 grid aspect-square w-full max-w-[min(16rem,50dvh)] place-items-center rounded-full p-4 shadow-inner"
          style={{ background: `conic-gradient(var(--accent-primary) ${progress}%, var(--accent-secondary-tint) ${progress}% 100%)` }}
        >
          <div className="grid h-full w-full place-items-center rounded-full bg-bg-main">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-text-secondary">
                {running ? 'Stay locked in' : 'Paused'}
              </p>
              <p
                role="timer"
                className="mt-1 text-[clamp(1.35rem,min(9vw,7.7dvh),2.75rem)] font-extrabold tracking-tight tabular-nums text-text-primary"
              >
                {formattedTime}
              </p>
              <p className="mt-2 text-xs font-semibold text-holiday-text">{Math.round(progress)}% of this session</p>
            </div>
          </div>
        </div>

        {avoidedDistractions.length > 0 && (
          <div className="mt-5 w-full">
            <p className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">Pledged to avoid</p>
            <div className="mt-1.5 flex flex-wrap justify-center gap-1.5">
              {avoidedDistractions.map((tag) => (
                <span
                  key={tag}
                  className="max-w-full break-all rounded-full border border-border-subtle bg-bg-card px-2.5 py-0.5 text-xs font-semibold text-text-primary"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <footer className="mx-auto flex w-full max-w-md flex-col items-center gap-4 pt-2">
        {noPause && running ? <p className="text-sm font-semibold">No pauses during Strict work</p> : <button
          type="button"
          onClick={onTogglePause}
          className="inline-flex h-14 min-w-44 items-center justify-center gap-2 rounded-full bg-[#3A422E] px-6 text-sm font-bold text-[#FEFAE0] shadow-sm transition hover:bg-[#2B2D26] dark:bg-accent-primary dark:text-bg-main"
        >
          {running ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
          {running ? 'Pause' : 'Resume'}
        </button>}

        <HoldToGiveUpButton onComplete={onOpenGiveUp} />
      </footer>

      {giveUpOpen && (
        <Modal open title="End Focus Lock early?" onClose={onCancelGiveUp} maxWidthClass="max-w-sm">
          <p className="text-sm text-text-secondary">
            Ending early marks this session as <strong>Interrupted</strong> with no completion credit.
          </p>
          <fieldset className="mt-3 grid gap-2">
            <legend className="mb-2 text-sm font-semibold">Reason for ending early</legend>
            {GIVE_UP_REASONS.map((item) => (
              <label
                key={item}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors',
                  reason === item
                    ? 'border-accent-primary bg-success-bg text-success-text'
                    : 'border-border-subtle bg-bg-card text-text-primary hover:bg-bg-elevated',
                )}
              >
                <input type="radio" name="focus-lock-end-reason" checked={reason === item}
                  onChange={() => setReason(item)} className="accent-accent-primary" />
                {item}
              </label>
            ))}
          </fieldset>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={onCancelGiveUp} className="flex-1">
              Stay Locked In
            </Button>
            <Button type="button" variant="danger" onClick={() => onConfirmGiveUp(reason)} className="flex-1">
              End Session
            </Button>
          </div>
        </Modal>
      )}
    </dialog>
  );
}
