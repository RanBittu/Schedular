import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { saveBrowserGeminiKey } from '@/services/ai';
import { authStorageKey, supabase, type Account } from '@/services/cloud';
import { saveLocalDatabase } from '@/services/storage';

const AccountContext = createContext<(Account & { deleteAccount: () => Promise<void> }) | undefined>(undefined);

export function useAccount() {
  return useContext(AccountContext);
}

export function AccountProvider({ children, signedOut }: { children: ReactNode; signedOut: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  const [deleted, setDeleted] = useState(false);
  const deletedUser = useRef<string>();
  useEffect(() => {
    if (!deleted) return;
    const timer = window.setTimeout(() => setDeleted(false), 6500);
    return () => window.clearTimeout(timer);
  }, [deleted]);

  const activeUser = useRef<string>();
  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      if (next && next.user.id === deletedUser.current) return;
      if (activeUser.current && activeUser.current !== next?.user.id) {
        try { localStorage.removeItem(`scheduler_pending_v1:${activeUser.current}`); } catch { /* storage unavailable */ }
      }
      activeUser.current = next?.user.id;
      setSession(next);
    });
    return () => subscription.unsubscribe();
  }, []);

  if (!supabase) return children;
  if (session === undefined) return <p role="status" className="p-8 text-text-secondary">Checking sign-in…</p>;
  if (!session) return <>
    {signedOut}
    {deleted && <p role="status" className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-sm rounded-xl bg-success-bg p-4 text-sm font-semibold text-success-text shadow-card">
      Your account and planner data have been deleted.
    </p>}
  </>;

  const client = supabase;
  const deleteAccount = async () => {
    const { error } = await client.rpc('delete_user_account');
    if (error) throw new Error(error.message);
    const userId = session.user.id;
    deletedUser.current = userId;
    activeUser.current = undefined;

    saveLocalDatabase(null);
    try {
      saveBrowserGeminiKey(userId, '');
      localStorage.removeItem(`scheduler_pending_v1:${userId}`);
      localStorage.removeItem(`scheduler_local_import_v1:${userId}`);
      if (authStorageKey) {
        for (const suffix of ['', '-code-verifier', '-user']) {
          localStorage.removeItem(authStorageKey + suffix);
        }
      }
    } catch { /* Storage unavailable. */ }
    setSession(null);
    setDeleted(true);
    void client.auth.signOut({ scope: 'local' }).catch(() => { /* Auth was removed by the RPC. */ });
  };

  return <AccountContext.Provider value={{ client, session, deleteAccount }}>
    {children}
  </AccountContext.Provider>;
}
