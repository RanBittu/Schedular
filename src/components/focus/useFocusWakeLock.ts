import { useEffect } from 'react';

export function useFocusWakeLock(running: boolean) {
  useEffect(() => {
    if (!running || !navigator.wakeLock) return;
    let active = true;
    let pending = false;
    let lock: WakeLockSentinel | undefined;
    const acquire = async () => {
      if (pending || document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      pending = true;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (!active || document.visibilityState !== 'visible') await next.release();
        else lock = next;
      } catch { /* The timer works without a wake lock. */ }
      finally { pending = false; }
    };
    void acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', acquire);
      if (lock && !lock.released) void lock.release().catch(() => {});
    };
  }, [running]);
}
