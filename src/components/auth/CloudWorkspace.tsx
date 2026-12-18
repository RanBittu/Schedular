import { useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Card } from '@/components/ui/Primitives';
import { CreateProfileForm } from '@/components/profile/CreateProfileForm';
import { isAvatarDataUrl, saveAvatarPhoto } from '@/services/avatars';
import { loadLocalDatabase, saveLocalDatabase } from '@/services/storage';
import { importLocalWorkspace, profilesToImport } from '@/services/cloud';
import { newWorkspace } from '@/services/workspaceDefaults';
import { useAccount } from '@/store/AccountContext';
import { useCloudWorkspace } from '@/store/useCloudWorkspace';
import { SchedulerProvider } from '@/store/SchedulerContext';
import { SignOutButton, WorkspaceSignOutContext } from './SignOutButton';
import { WorkspaceLoading } from './WorkspaceLoading';
import { useTheme } from '@/store/ThemeContext';
import type { SchedulerDatabase } from '@/types/scheduler';

export function CloudWorkspace({ children }: { children: ReactNode }) {
  const account = useAccount();
  return account ? <WorkspaceSession key={account.session.user.id}>{children}</WorkspaceSession>
    : <LocalWorkspace>{children}</LocalWorkspace>;
}

function LocalWorkspace({ children }: { children: ReactNode }) {
  const { theme, restoreWorkspaceTheme } = useTheme();
  const [db, setLocalState] = useState(loadLocalDatabase);
  const current = useRef(db);
  useEffect(() => restoreWorkspaceTheme(db?.theme), [db?.theme, restoreWorkspaceTheme]);
  const setLocal = useCallback((next: SchedulerDatabase | null) => {
    current.current = next;
    saveLocalDatabase(next);
    setLocalState(next);
  }, []);
  const setDb = useCallback((update: (previous: SchedulerDatabase) => SchedulerDatabase) => {
    if (!current.current) return;
    const next = update(current.current);
    if (next !== current.current) setLocal(next);
  }, [setLocal]);

  const replaceDb = (next: SchedulerDatabase) => {
    if (!saveLocalDatabase(next)) return false;
    current.current = next;
    setLocalState(next);
    return true;
  };

  const resetAllData = () => {
    setLocal(null);
  };

  return (
    <WorkspaceEntry workspace={db && { db, setDb, replaceDb, resetAllData }} setup={(
      <CreateProfileForm onCreate={(profile) => setLocal(newWorkspace({
        ...profile, id: crypto.randomUUID(), email: '',
      }, theme))} />
    )}>
      {children}
    </WorkspaceEntry>
  );
}

function WorkspaceSession({ children }: { children: ReactNode }) {
  const account = useAccount()!;
  const { theme, restoreWorkspaceTheme } = useTheme();
  const { db, setDb, replaceDb, loaded, status, syncState, connectionError, initialize, retry, syncBeforeSignOut } = useCloudWorkspace(account);
  const user = account.session.user;
  const migrationKey = `scheduler_local_import_v1:${user.id}`;
  const [local] = useState(() => {
    const saved = loadLocalDatabase();
    const students = saved?.students.filter(({ id }) => id !== 'stu-aarav' && id !== 'stu-ananya');
    return saved && students?.length ? { ...saved, students } : null;
  });
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState('');
  const [canImport, setCanImport] = useState(() => {
    try { return localStorage.getItem(migrationKey) !== 'done'; } catch { return true; }
  });
  const accountName = user.user_metadata.full_name ?? user.user_metadata.name;
  useEffect(() => restoreWorkspaceTheme(db?.theme), [db?.theme, restoreWorkspaceTheme]);

  const finishMigration = () => {
    if (!account.canCache(user.id)) return;
    try { localStorage.setItem(migrationKey, 'done'); } catch { /* storage unavailable */ }
    setCanImport(false);
  };

  const importData = async () => {
    if (!db || !local || importing) return;
    setImporting(true);
    setImportError('');
    const deviceKey = 'scheduler_local_import_source_v1';
    let prefix: string = crypto.randomUUID();
    try {
      prefix = localStorage.getItem(deviceKey) ?? prefix;
      localStorage.setItem(deviceKey, prefix);
    } catch { /* storage unavailable */ }
    try {
      const profiles = profilesToImport(db, local, prefix);
      const students = await Promise.all(profiles.map(async (student) => {
        if (!student.avatar || !isAvatarDataUrl(student.avatar)) return student;
        const blob = await (await fetch(student.avatar)).blob();
        return { ...student, avatar: await saveAvatarPhoto(blob, account) };
      }));
      setDb((current) => importLocalWorkspace(current, { ...local, students }, prefix));
      if (await syncBeforeSignOut()) finishMigration();
    } catch (failure) {
      setImportError(failure instanceof Error ? failure.message : 'Could not import the local workspace.');
    } finally {
      setImporting(false);
    }
  };

  if (!loaded) return <WorkspaceLoading error={connectionError} retry={retry}><SignOutButton /></WorkspaceLoading>;

  return (
    <WorkspaceSignOutContext.Provider value={syncBeforeSignOut}>
      <WorkspaceEntry
        workspace={db ? { db, setDb, replaceDb, status: importError || (importing ? 'Importing local planner…' : status), syncState: importError ? 'error' : importing ? 'saving' : syncState, retry, sync: syncBeforeSignOut, importLocalData: local && canImport && !importing ? () => void importData() : undefined } : null}
        setup={<CreateProfileForm initialName={typeof accountName === 'string' ? accountName : ''}
          onCreate={(profile) => void initialize(newWorkspace({ ...profile, id: user.id, email: user.email ?? '' }, theme))} />}
      >
        {children}
      </WorkspaceEntry>
    </WorkspaceSignOutContext.Provider>
  );
}

function WorkspaceEntry({ workspace, setup, children }: {
  workspace: ComponentProps<typeof SchedulerProvider>['workspace'] | null;
  setup: ReactNode;
  children: ReactNode;
}) {
  if (workspace) {
    return <SchedulerProvider workspace={workspace}>{children}</SchedulerProvider>;
  }

  return (
    <main className="mobile-app grid min-h-dvh place-items-center bg-bg-main p-3 text-text-primary sm:p-5">
      <Card className="w-full min-w-0 max-w-2xl space-y-4 p-4 sm:p-6">
        {setup}
      </Card>
    </main>
  );
}
