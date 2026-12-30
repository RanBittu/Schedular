import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { LockOpen } from 'lucide-react';
import { GIVE_UP_HOLD_MS, pulse } from '@/services/pwaFocusLock';
import { cn } from '@/utils/cn';

interface HoldToGiveUpButtonProps {
  onComplete: () => void;
  disabled?: boolean;
}

/**
 * Frictioned 3-second press-and-hold exit control supporting touch, mouse, and keyboard (Space/Enter).
 */
export function HoldToGiveUpButton({ onComplete, disabled }: HoldToGiveUpButtonProps) {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const holdStartRef = useRef<number | null>(null);
  const frameRef = useRef<number>();
  const completedRef = useRef(false);

  const stopHold = useCallback((cancelled = true) => {
    if (frameRef.current !== undefined) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = undefined;
    }
    const wasHolding = holdStartRef.current !== null;
    holdStartRef.current = null;
    setHolding(false);
    setProgress(0);
    if (cancelled && wasHolding && !completedRef.current) {
      setStatusText('Give up cancelled. Keep focusing.');
    }
  }, []);

  useEffect(() => {
    const cancelHold = () => stopHold();
    const onVisibilityChange = () => {
      if (document.hidden) cancelHold();
    };
    window.addEventListener('blur', cancelHold);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('blur', cancelHold);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (frameRef.current !== undefined) cancelAnimationFrame(frameRef.current);
    };
  }, [stopHold]);

  const startHold = useCallback(() => {
    if (disabled || holdStartRef.current !== null) return;
    completedRef.current = false;
    const start = performance.now();
    holdStartRef.current = start;
    setHolding(true);
    setStatusText('Holding to give up. Keep holding for 3 seconds.');

    let stage = 0;
    const tick = (now: number) => {
      if (holdStartRef.current === null) return;
      const elapsed = now - holdStartRef.current;
      const ratio = Math.min(1, elapsed / GIVE_UP_HOLD_MS);
      setProgress(ratio * 100);
      if (Math.floor(ratio * 3) > stage) {
        stage = Math.floor(ratio * 3);
        pulse(stage === 3 ? 45 : 12);
      }
      if (ratio >= 1) {
        completedRef.current = true;
        holdStartRef.current = null;
        frameRef.current = undefined;
        setHolding(false);
        setProgress(0);
        setStatusText('Unlock prompt opened.');
        onComplete();
        return;
      }
      frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
  }, [disabled, onComplete]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (!event.repeat) startHold();
  };

  const handleKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    stopHold(true);
  };

  const remainingSeconds = Math.max(1, Math.ceil(((100 - progress) / 100) * (GIVE_UP_HOLD_MS / 1000)));
  const radius = 15;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress / 100);

  return (
    <div className="flex flex-col items-center gap-1.5">
      <button
        type="button"
        disabled={disabled}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture?.(event.pointerId);
          startHold();
        }}
        onPointerUp={() => stopHold(true)}
        onPointerCancel={() => stopHold(true)}
        onLostPointerCapture={() => stopHold(true)}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        onBlur={() => stopHold(true)}
        onContextMenu={(event) => event.preventDefault()}
        aria-label="Hold for 3 seconds to give up Focus Lock session"
        aria-describedby="hold-to-give-up-hint"
        className={cn(
          'relative inline-flex min-h-14 min-w-52 select-none touch-none items-center justify-center gap-3 overflow-hidden rounded-full border px-5 py-2.5 text-sm font-bold transition-transform active:scale-[0.98]',
          holding
            ? 'border-danger-text bg-danger-bg text-danger-text shadow-sm'
            : 'border-border-subtle bg-bg-card text-text-primary hover:bg-bg-elevated dark:bg-bg-elevated dark:hover:bg-bg-card',
        )}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 bg-danger-text/15 transition-none"
          style={{ width: `${progress}%` }}
        />
        <span className="relative z-10 grid size-9 shrink-0 place-items-center">
          <svg className="size-9 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
            <circle
              cx="18"
              cy="18"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.2"
              strokeWidth="3"
            />
            <circle
              cx="18"
              cy="18"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <LockOpen className="absolute size-4" aria-hidden="true" />
        </span>
        <span className="relative z-10 text-left leading-tight">
          <span className="block">{holding ? `Keep holding… ${remainingSeconds}s` : 'Hold to Give Up'}</span>
          <span className="block text-[11px] font-semibold opacity-75">
            {holding ? 'Release to cancel' : '3s press & hold'}
          </span>
        </span>
      </button>
      <p id="hold-to-give-up-hint" className="text-[11px] text-text-secondary">
        Press and hold (or hold Space / Enter) for 3s to exit early
      </p>
      <span role="status" aria-live="polite" className="sr-only">
        {statusText}
      </span>
    </div>
  );
}
