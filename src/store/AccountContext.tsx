import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { removeAccountAvatars } from '@/services/avatars';
import { authStorageKey, supabase, type Account } from '@/services/cloud';
import { clearAccountCache } from '@/services/accountCache';
import { saveLocalDatabase } from '@/services/storage';
import { connectionTimeoutMs } from '@/components/auth/WorkspaceLoading';

const AccountStatusContext = createContext<'local' | 'loading' | 'signed-out' | 'signed-in'>('local');
export const useAccountStatus = () => useContext(AccountStatusContext);

const AccountRecoveryContext = createContext<{
  error?: string; retry: () => void; signOut: () => Promise<void>;
} | undefined>(undefined);
export const useAccountRecovery = () => useContext(AccountRecoveryContext);

const AccountContext = createContext<(Account & { deleteAccount: () => Promise<void>; signOut: () => Promise<void>; canCache: (userId: string) => boolean }) | undefined>(undefined);

export function useAccount() {
  return useContext(AccountContext);
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  const [authError, setAuthError] = useState<string>();
  const [authAttempt, setAuthAttempt] = useState(0);
  const [deleted, setDeleted] = useState(false);
  const deletedUser = useRef<string>();
  useEffect(() => {
    if (!deleted) return;
    const timer = window.setTimeout(() => setDeleted(false), 6500);
    return () => window.clearTimeout(timer);
  }, [deleted]);

  const activeUser = useRef<string>();
  const canCache = useCallback((userId: string) => activeUser.current === userId, []);
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    let authEventReceived = false;
    const receiveSession = (next: Session | null) => {
      if (!active || (next && next.user.id === deletedUser.current)) return;
      setAuthError(undefined);
      if (!next) clearAccountCache(undefined, activeUser.current ? authStorageKey : undefined);
      else if (activeUser.current && activeUser.current !== next.user.id) clearAccountCache(activeUser.current);
      activeUser.current = next?.user.id;
      setSession(next);
    };
    if (!navigator.onLine) {
      // Open an already cached workspace without asking the SDK to refresh a token offline.
      let cached: Session | null = null;
      try {
        const saved = authStorageKey && JSON.parse(localStorage.getItem(authStorageKey) ?? 'null') as Session | null;
        if (saved && saved.user?.id && saved.access_token && saved.refresh_token
          && localStorage.getItem(`scheduler_workspace_cache_v1:${saved.user.id}`)) cached = saved;
      } catch { /* There is no usable workspace cache. */ }
      if (cached) receiveSession(cached);
      else setSession(null);
      const reconnect = () => setAuthAttempt((attempt) => attempt + 1);
      const onStorage = (event: StorageEvent) => {
        if (event.key === authStorageKey && !event.newValue) receiveSession(null);
      };
      window.addEventListener('online', reconnect);
      window.addEventListener('storage', onStorage);
      return () => {
        active = false;
        window.removeEventListener('online', reconnect);
        window.removeEventListener('storage', onStorage);
      };
    }
    const timer = window.setTimeout(() => {
      if (!authEventReceived) setAuthError('Sign-in took too long. Check your connection and try again.');
    }, connectionTimeoutMs);
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'INITIAL_SESSION') return;
      authEventReceived = true;
      window.clearTimeout(timer);
      receiveSession(next);
    });
    const finish = (next: Session | null, message?: string) => {
      if (!active || authEventReceived) return;
      window.clearTimeout(timer);
      if (!navigator.onLine && !next && activeUser.current) return;
      if (message) setAuthError(message);
      else receiveSession(next);
    };
    void supabase.auth.getSession().then(({ data, error }) => finish(data.session, error?.message))
      .catch((error: unknown) => finish(null, error instanceof Error ? error.message : 'Could not check sign-in.'));
    return () => { active = false; window.clearTimeout(timer); subscription.unsubscribe(); };
  }, [authAttempt]);

  if (!supabase) return children;
  const client = supabase;
  const signOut = async () => {
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) throw error;
    activeUser.current = undefined;
    clearAccountCache(undefined, authStorageKey);
    setAuthError(undefined);
    setSession(null);
  };
  if (!session) return <AccountStatusContext.Provider value={session === undefined ? 'loading' : 'signed-out'}>
    <AccountRecoveryContext.Provider value={{
      error: authError,
      retry: () => { setAuthError(undefined); setAuthAttempt((attempt) => attempt + 1); },
      signOut: async () => {
        try { await signOut(); }
        catch { setAuthError('Could not sign out. Try again.'); }
      },
    }}>
      {children}
    </AccountRecoveryContext.Provider>
    {deleted && <p role="status" className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-sm rounded-xl bg-success-bg p-4 text-sm font-semibold text-success-text shadow-card">
      Your account and planner data have been deleted.
    </p>}
  </AccountStatusContext.Provider>;
  const deleteAccount = async () => {
    await removeAccountAvatars({ client, session });
    const { error } = await client.rpc('delete_user_account');
    if (error) throw new Error(error.message);
    const userId = session.user.id;
    deletedUser.current = userId;
    activeUser.current = undefined;

    saveLocalDatabase(null);
    clearAccountCache(undefined, authStorageKey);
    setSession(null);
    setDeleted(true);
    void client.auth.signOut({ scope: 'local' }).catch(() => { /* Auth was removed by the RPC. */ });
  };

  return <AccountStatusContext.Provider value="signed-in">
    <AccountContext.Provider value={{ client, session, deleteAccount, signOut, canCache }}>{children}</AccountContext.Provider>
  </AccountStatusContext.Provider>;
}
