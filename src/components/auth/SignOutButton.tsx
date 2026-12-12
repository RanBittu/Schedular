import { createContext, useContext, useState } from 'react';
import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/Primitives';
import { useAccount } from '@/store/AccountContext';

export const WorkspaceSignOutContext = createContext<(() => Promise<boolean>) | undefined>(undefined);

export const LocalSignOutContext = createContext<(() => void) | undefined>(undefined);

export function SignOutButton({ compact = false, className, id }: { compact?: boolean; className?: string; id?: string }) {
  const account = useAccount();
  const localSignOut = useContext(LocalSignOutContext);
  const syncBeforeSignOut = useContext(WorkspaceSignOutContext);
  const [pending, setPending] = useState(false);
  const [unsynced, setUnsynced] = useState(false);
  const [error, setError] = useState('');

  if (localSignOut) return <Button id={id} variant="ghost" type="button" className={className} aria-label="Sign out" title="Sign out" onClick={localSignOut}>
    <LogOut size={17} aria-hidden="true" />{!compact && 'Sign out'}
  </Button>;
  if (!account) return null;
  const signOut = async () => {
    setPending(true);
    setError('');
    try {
      if (!unsynced && syncBeforeSignOut && !(await syncBeforeSignOut())) {
        setUnsynced(true);
        setError('Some planner changes could not sync. Signing out now will discard them on this device.');
        return;
      }
      await account.signOut();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not sign out. Try again.');
    } finally {
      setPending(false);
    }
  };

  const label = unsynced ? 'Sign out without syncing' : 'Sign out';
  return <div className="min-w-0">
    <Button id={id} variant="ghost" type="button" className={className} title={label} aria-label={label} disabled={pending} onClick={() => void signOut()}>
      <LogOut size={17} aria-hidden="true" />
      {!compact && (pending ? 'Signing out…' : label)}
    </Button>
    {error && <p role="alert" className="mt-1 break-words text-xs text-danger-text">{error}</p>}
    {unsynced && <Button size="sm" variant="outline" type="button" onClick={() => { setUnsynced(false); setError(''); }}>Cancel</Button>}
  </div>;
}
