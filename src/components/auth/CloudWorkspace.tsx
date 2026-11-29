import { lazy, Suspense, useCallback, useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Button, Card } from '@/components/ui/Primitives';
import { CreateProfileForm } from '@/components/profile/CreateProfileForm';
import { saveAvatarPhoto } from '@/services/avatars';
import { canImportPdf } from '@/services/workspaceModes';
import { loadLocalDatabase, saveLocalDatabase } from '@/services/storage';
import { importLocalWorkspace } from '@/services/cloud';
import { newWorkspace } from '@/services/workspaceDefaults';
import { GeminiKeyProvider } from '@/store/GeminiKeyContext';
import { useAccount } from '@/store/AccountContext';
import { useCloudWorkspace } from '@/store/useCloudWorkspace';
import { SchedulerProvider, useScheduler } from '@/store/SchedulerContext';
import { SignOutButton, WorkspaceSignOutContext } from './SignOutButton';
import { useTheme } from '@/store/ThemeContext';
import type { SchedulerDatabase } from '@/types/scheduler';

const PdfImport = lazy(async () => ({
  default: (await import('@/components/planner/PdfImportModal')).PdfImportModal,
}));

export function CloudWorkspace({ children }: { children: ReactNode }) {
  const account = useAccount();
  return account ? <GeminiKeyProvider key={account.session.user.id}><WorkspaceSession>{children}</WorkspaceSession></GeminiKeyProvider>
    : <LocalWorkspace>{children}</LocalWorkspace>;
}

function LocalWorkspace({ children }: { children: ReactNode }) {
  const { theme } = useTheme();
  const [db, setLocal] = useState(loadLocalDatabase);
  const setDb = useCallback((update: (previous: SchedulerDatabase) => SchedulerDatabase) => {
    setLocal((previous) => previous ? update(previous) : previous);
  }, []);
  useEffect(() => {
    if (db) saveLocalDatabase(db);
  }, [db]);

  const resetAllData = () => {
    saveLocalDatabase(null);
    setLocal(null);
  };

  return (
    <WorkspaceEntry workspace={db && { db, setDb, resetAllData }} setup={(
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
  const { theme, setTheme } = useTheme();
  const { db, setDb, loaded, status, initialize, retry, syncBeforeSignOut } = useCloudWorkspace(account);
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
  useEffect(() => {
    if (db?.theme) setTheme(db.theme);
  }, [db?.theme, setTheme]);

  const finishMigration = () => {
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
      const imported = new Set(db.students.map(({ id }) => id));
      const students = await Promise.all(local.students.map(async (student) => {
        if (imported.has(`${prefix}:${student.id}`) || !student.avatar?.startsWith('data:')) return student;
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

  return (
    <WorkspaceSignOutContext.Provider value={syncBeforeSignOut}>
      <WorkspaceEntry
        workspace={loaded && db ? { db, setDb, status: importError || (importing ? 'Importing local planner…' : status), retry, importLocalData: local && canImport && !importing ? () => void importData() : undefined } : null}
        setup={loaded ? (
          <CreateProfileForm initialName={typeof accountName === 'string' ? accountName : ''}
            onCreate={(profile) => void initialize(newWorkspace({ ...profile, id: user.id, email: user.email ?? '' }, theme))} />
        ) : (
          <>
            <h1 className="text-xl font-bold">Opening your workspace</h1>
            <p role="status" className="text-sm text-text-secondary">{status}</p>
            <Button variant="outline" onClick={retry}>Retry</Button>
            <SignOutButton />
          </>
        )}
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
  const db = workspace?.db;
  const student = db?.students.find(({ id }) => id === db.activeStudentId) ?? db?.students[0];
  const modes = student?.plannerModes;
  const requiresFirstPdfImport = student?.needsFirstPdfImport && canImportPdf(student) && (!modes?.length || modes.includes('planner'));
  if (workspace && !requiresFirstPdfImport) {
    return <SchedulerProvider workspace={workspace}>{children}</SchedulerProvider>;
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-bg-main p-3 text-text-primary sm:p-5">
      <Card className={`w-full min-w-0 space-y-4 p-4 sm:p-6 ${workspace ? 'max-w-4xl' : 'max-w-2xl'}`}>
        {workspace ? (
          <SchedulerProvider workspace={workspace}><FirstPdfImport /></SchedulerProvider>
        ) : setup}
      </Card>
    </main>
  );
}

function FirstPdfImport() {
  const { skipFirstPdfImport } = useScheduler();
  return (
    <>
      <Suspense fallback={<p role="status" className="text-sm text-text-secondary">Opening PDF import…</p>}>
        <PdfImport inline />
      </Suspense>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={skipFirstPdfImport}>Skip for now</Button>
        <SignOutButton />
      </div>
    </>
  );
}
