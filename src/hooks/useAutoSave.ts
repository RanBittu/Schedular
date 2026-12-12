import { useEffect, useRef } from 'react';

export function useAutoSave() {
  const pending = useRef(new Map<string, { timer: number; save: () => void }>());

  const flush = (field: string) => {
    const entry = pending.current.get(field);
    if (!entry) return;
    window.clearTimeout(entry.timer);
    pending.current.delete(field);
    entry.save();
  };

  useEffect(() => {
    const flushAll = () => {
      for (const field of [...pending.current.keys()]) flush(field);
    };
    const onVisibility = () => { if (document.visibilityState === 'hidden') flushAll(); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      flushAll();
    };
  }, []);

  return {
    queue(field: string, save?: () => void) {
      window.clearTimeout(pending.current.get(field)?.timer);
      pending.current.delete(field);
      if (save) pending.current.set(field, { timer: window.setTimeout(() => flush(field), 350), save });
    },
    flush,
  };
}
