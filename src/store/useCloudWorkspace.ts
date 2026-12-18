import { useCallback, useEffect, useRef, useState } from 'react';
import { applyPatch, decodeWorkspace, diffWorkspace, encodeWorkspace, readWorkspace, writeWorkspace, type Account, type Workspace } from '@/services/cloud';
import { connectionTimeoutMs } from '@/components/auth/WorkspaceLoading';
import type { SchedulerDatabase } from '@/types/scheduler';

export type CloudSyncState = 'synced' | 'saving' | 'offline' | 'error';

export function useCloudWorkspace({ client, session, canCache }: Account & { canCache: (userId: string) => boolean }) {
  const userId = session.user.id;
  const cacheKey = `scheduler_pending_v1:${userId}`;
  const workspaceKey = `scheduler_workspace_cache_v1:${userId}`;
  const [db, setDbState] = useState<SchedulerDatabase | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [connectionError, setConnectionError] = useState<string>();
  const [syncState, setSyncState] = useState<CloudSyncState>('saving');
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

  const savePending = useCallback((next = current.current) => {
    if (!canCache(userId)) return false;
    try {
      const patch = diffWorkspace(base.current, encodeWorkspace(next));
      if (Object.keys(patch).length) localStorage.setItem(cacheKey, JSON.stringify(patch));
      else localStorage.removeItem(cacheKey);
      return true;
    } catch { return false; }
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
    if (!navigator.onLine) {
      setSyncState('offline');
      setStatus('Offline. Changes are saved on this device.');
      if (!bootstrapped.current && !restoreWorkspace()) setConnectionError('Connect to the internet to load this workspace.');
      return false;
    }
    setSyncState('saving');
    try {
      if (pullNeeded.current || !bootstrapped.current) {
        pullNeeded.current = false;
        setConnectionError(undefined);
        // The read RPC returns an empty workspace for new accounts. The first save creates the profile.
        const connection = new AbortController();
        const timer = window.setTimeout(() => connection.abort(), connectionTimeoutMs);
        const remote = await readWorkspace(client, connection.signal).catch((error: unknown) => {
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
      if (mounted.current) {
        setSyncState(navigator.onLine ? 'synced' : 'offline');
        setStatus(navigator.onLine ? 'Cloud sync is up to date.' : 'Offline. Changes are saved on this device.');
      }
      return true;
    } catch (error) {
      pullNeeded.current = true;
      if (mounted.current) {
        setSyncState(navigator.onLine ? 'error' : 'offline');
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
    setSyncState(navigator.onLine ? 'saving' : 'offline');
    setStatus(navigator.onLine ? 'Changes pending sync…' : 'Offline. Changes are saved on this device.');
    savePending();
    schedule();
  }, [publish, savePending, schedule]);

  const replaceDb = (next: SchedulerDatabase) => {
    if (!savePending(next)) return false;
    publish(next);
    setSyncState(navigator.onLine ? 'saving' : 'offline');
    setStatus(navigator.onLine ? 'Changes pending sync…' : 'Offline. Changes are saved on this device.');
    schedule();
    return true;
  };

  const initialize = useCallback(async (next: SchedulerDatabase) => {
    publish(next);
    savePending();
    await flush();
  }, [flush, publish, savePending]);

  useEffect(() => {
    mounted.current = true;
    let channel: ReturnType<typeof client.channel> | undefined;
    const pull = () => { pullNeeded.current = true; if (navigator.onLine) schedule(); };
    const connect = () => {
      if (!channel && navigator.onLine) {
        channel = client.channel(`scheduler:${userId}:${crypto.randomUUID()}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `user_id=eq.${userId}` }, pull)
          .subscribe((state) => { if (state === 'SUBSCRIBED') pull(); });
      }
    };
    const online = () => { connect(); pull(); };
    const offline = () => {
      pullNeeded.current = true;
      setSyncState('offline');
      setStatus('Offline. Changes are saved on this device.');
    };
    connect();
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    window.addEventListener('focus', pull);
    void flush();
    return () => {
      mounted.current = false;
      clearTimeout(pending.current);
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
      window.removeEventListener('focus', pull);
      if (channel) void client.removeChannel(channel);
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
  return { db, setDb, replaceDb, loaded, status, syncState, connectionError, initialize, retry, syncBeforeSignOut };
}
