import { useCallback, useEffect, useRef, useState } from 'react';
import { applyPatch, decodeWorkspace, diffWorkspace, encodeWorkspace, readWorkspace, writeWorkspace, type Account, type Workspace } from '@/services/cloud';
import { connectionTimeoutMs } from '@/components/auth/WorkspaceLoading';
import type { SchedulerDatabase } from '@/types/scheduler';

export function useCloudWorkspace({ client, session, canCache }: Account & { canCache: (userId: string) => boolean }) {
  const userId = session.user.id;
  const cacheKey = `scheduler_pending_v1:${userId}`;
  const workspaceKey = `scheduler_workspace_cache_v1:${userId}`;
  const [db, setDbState] = useState<SchedulerDatabase | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [connectionError, setConnectionError] = useState<string>();
  const [status, setStatus] = useState('Connecting to cloud…');
  const base = useRef<Workspace>(encodeWorkspace(null));
  const current = useRef<SchedulerDatabase | null>(null);
  const inFlight = useRef<Promise<void>>();
  const pullNeeded = useRef(true);
  const mounted = useRef(false);
  const bootstrapped = useRef(false);
  const pending = useRef<ReturnType<typeof setTimeout>>();

  const publish = useCallback((next: SchedulerDatabase | null) => {
    current.current = next;
    setDbState(next);
  }, []);

  const savePending = useCallback(() => {
    if (!canCache(userId)) return;
    try {
      const patch = diffWorkspace(base.current, encodeWorkspace(current.current));
      if (Object.keys(patch).length) localStorage.setItem(cacheKey, JSON.stringify(patch));
      else localStorage.removeItem(cacheKey);
    } catch { /* storage may be unavailable */ }
  }, [cacheKey, canCache, userId]);

  const cacheWorkspace = useCallback((workspace: Workspace) => {
    if (!canCache(userId)) return;
    try { localStorage.setItem(workspaceKey, JSON.stringify(workspace)); } catch { /* storage may be unavailable */ }
  }, [canCache, userId, workspaceKey]);

  const restoreWorkspace = useCallback(() => {
    if (!canCache(userId)) return false;
    try {
      const stored = localStorage.getItem(workspaceKey);
      if (!stored) return false;
      const workspace = JSON.parse(stored) as Workspace;
      const changes = JSON.parse(localStorage.getItem(cacheKey) ?? '{}');
      const next = decodeWorkspace(applyPatch(workspace, changes));
      if (!next) return false;
      base.current = workspace;
      publish(next);
      bootstrapped.current = true;
      setLoaded(true);
      return true;
    } catch { return false; }
  }, [cacheKey, canCache, publish, userId, workspaceKey]);

  const runSync = useCallback(async (): Promise<boolean> => {
    if (!mounted.current) return false;
    clearTimeout(pending.current);
    try {
      if (pullNeeded.current || !bootstrapped.current) {
        pullNeeded.current = false;
        // The read RPC returns an empty workspace for new accounts. The first save creates the profile.
        const connection = !bootstrapped.current ? new AbortController() : undefined;
        const timer = connection && window.setTimeout(() => connection.abort(), connectionTimeoutMs);
        const remote = await readWorkspace(client, connection?.signal).catch((error: unknown) => {
          if (connection?.signal.aborted) throw new Error('The workspace took too long to load. Check your connection and try again.');
          throw error;
        }).finally(() => window.clearTimeout(timer));
        if (!mounted.current) return false;
        let changes = diffWorkspace(base.current, encodeWorkspace(current.current));
        if (!bootstrapped.current) {
          try {
            const parsed: unknown = JSON.parse(localStorage.getItem(cacheKey) ?? '{}');
            changes = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as typeof changes : {};
          } catch { /* ignore stale cache */ }
        }
        const previous = bootstrapped.current ? base.current : undefined;
        base.current = remote;
        cacheWorkspace(remote);
        publish(decodeWorkspace(applyPatch(remote, changes, previous)));
        bootstrapped.current = true;
        setLoaded(true);
        savePending();
      }

      for (let attempt = 0; attempt < 4; attempt++) {
        if (!current.current) break;
        const sent = encodeWorkspace(current.current);
        const before = base.current;
        const patch = diffWorkspace(before, sent);
        if (!Object.keys(patch).length) break;
        if (before.revisionTrackerSupported === false && (patch.revision_plans || patch.revision_items)) {
          throw new Error('Changes are saved on this device. Cloud sync needs the Revision Tracker migration.');
        }
        setStatus('Syncing…');
        const result = await writeWorkspace(client, before.revision, patch);
        if (!mounted.current) return false;
        const previous = result.conflict ? before : sent;
        const edits = diffWorkspace(previous, encodeWorkspace(current.current));
        base.current = result.workspace;
        cacheWorkspace(result.workspace);
        publish(decodeWorkspace(applyPatch(result.workspace, edits, previous)));
        savePending();
        if (attempt === 3 && Object.keys(diffWorkspace(base.current, encodeWorkspace(current.current))).length) {
          throw new Error('Workspace changed on another device. Retry sync.');
        }
      }
      if (mounted.current) setStatus('Cloud sync is up to date.');
      return true;
    } catch (error) {
      pullNeeded.current = true;
      if (mounted.current) {
        const message = error && typeof error === 'object' && 'message' in error
          ? String(error.message) : 'Cloud sync failed. Retry when connected.';
        const responseStatus = error instanceof Error && 'status' in error ? Number(error.status) : 0;
        const connectionFailed = responseStatus === 0 || responseStatus === 408 || responseStatus >= 500;
        if (!bootstrapped.current && connectionFailed && restoreWorkspace()) {
          setStatus('Working from this device. Cloud sync will retry when connected.');
        } else {
          setStatus(message);
          if (!bootstrapped.current) setConnectionError(message);
        }
      }
      return false;
    }
  }, [cacheKey, cacheWorkspace, client, publish, restoreWorkspace, savePending]);

  const flush = useCallback(function sync(): Promise<void> {
    if (inFlight.current) return inFlight.current;
    const request = runSync().then((succeeded) => {
      inFlight.current = undefined;
      if (succeeded && pullNeeded.current && mounted.current) queueMicrotask(() => void sync());
    });
    inFlight.current = request;
    return request;
  }, [runSync]);

  const schedule = useCallback(() => {
    clearTimeout(pending.current);
    pending.current = setTimeout(() => void flush(), 220);
  }, [flush]);

  const setDb = useCallback((update: (previous: SchedulerDatabase) => SchedulerDatabase) => {
    if (!current.current) return;
    const next = update(current.current);
    if (next === current.current) return;
    publish(next);
    setStatus('Changes pending sync…');
    savePending();
    schedule();
  }, [publish, savePending, schedule]);

  const initialize = useCallback(async (next: SchedulerDatabase) => {
    publish(next);
    savePending();
    await flush();
  }, [flush, publish, savePending]);

  useEffect(() => {
    mounted.current = true;
    const pull = () => { pullNeeded.current = true; schedule(); };
    const channel = client.channel(`scheduler:${userId}:${crypto.randomUUID()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `user_id=eq.${userId}` }, pull)
      .subscribe((state) => { if (state === 'SUBSCRIBED') pull(); });
    window.addEventListener('online', pull);
    window.addEventListener('focus', pull);
    void flush();
    return () => {
      mounted.current = false;
      clearTimeout(pending.current);
      window.removeEventListener('online', pull);
      window.removeEventListener('focus', pull);
      void client.removeChannel(channel);
    };
  }, [client, flush, schedule, userId]);

  useEffect(() => {
    if (db && (pullNeeded.current || Object.keys(diffWorkspace(base.current, encodeWorkspace(db))).length)) schedule();
  }, [db, schedule]);

  const syncBeforeSignOut = async () => {
    const hasChanges = () => Object.keys(diffWorkspace(base.current, encodeWorkspace(current.current))).length > 0;
    if (hasChanges() || inFlight.current) await flush();
    return !hasChanges();
  };
  const retry = () => { setConnectionError(undefined); pullNeeded.current = true; void flush(); };
  return { db, setDb, loaded, status, connectionError, initialize, retry, syncBeforeSignOut };
}
