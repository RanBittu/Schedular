import { lazy, Suspense, useCallback, useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Button, Card, Input } from '@/components/ui/Primitives';
import { PlannerModePicker } from '@/components/planner/PlannerModePicker';
import { loadLocalDatabase, saveLocalDatabase } from '@/services/storage';
import { importLocalWorkspace } from '@/services/cloud';
import { newWorkspace } from '@/services/workspaceDefaults';
import { GeminiKeyProvider } from '@/store/GeminiKeyContext';
import { useAccount } from '@/store/AccountContext';
import { useCloudWorkspace } from '@/store/useCloudWorkspace';
import { SchedulerProvider, useScheduler } from '@/store/SchedulerContext';
import { SignOutButton, WorkspaceSignOutContext } from './SignOutButton';
import { plainText } from '@/utils/plainText';
import { useTheme } from '@/store/ThemeContext';
import type { PlannerMode, SchedulerDatabase } from '@/types/scheduler';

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

  const importData = () => {
    if (!db || !local) return;
    const deviceKey = 'scheduler_local_import_source_v1';
    let prefix: string = crypto.randomUUID();
    try {
      prefix = localStorage.getItem(deviceKey) ?? prefix;
      localStorage.setItem(deviceKey, prefix);
    } catch { /* storage unavailable */ }
    const next = importLocalWorkspace(db, local, prefix);
    void initialize({ ...next, theme: next.theme ?? theme }).then(async () => {
      if (await syncBeforeSignOut()) finishMigration();
    });
  };

  return (
    <WorkspaceSignOutContext.Provider value={syncBeforeSignOut}>
      <WorkspaceEntry
        workspace={loaded && db ? { db, setDb, status, retry, importLocalData: local && canImport ? importData : undefined } : null}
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
  const requiresFirstPdfImport = student?.needsFirstPdfImport && (!modes?.length || modes.includes('planner'));
  if (workspace && !requiresFirstPdfImport) {
    return <SchedulerProvider workspace={workspace}>{children}</SchedulerProvider>;
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-bg-main p-5 text-text-primary">
      <Card className={`w-full min-w-0 space-y-4 p-6 ${workspace ? 'max-w-4xl' : 'max-w-lg'}`}>
        {workspace ? (
          <SchedulerProvider workspace={workspace}><FirstPdfImport /></SchedulerProvider>
        ) : setup}
      </Card>
    </main>
  );
}

function CreateProfileForm({ initialName = '', onCreate }: {
  initialName?: string;
  onCreate: (profile: { name: string; grade: string; plannerModes: PlannerMode[] }) => void;
}) {
  const [name, setName] = useState(initialName);
  const [grade, setGrade] = useState('');
  const [modes, setModes] = useState<PlannerMode[]>(['planner']);
  const cleanName = plainText(name);
  const cleanGrade = plainText(grade);

  return (
    <form className="space-y-4" onSubmit={(event) => {
      event.preventDefault();
      if (cleanName && cleanGrade && modes.length) onCreate({ name: cleanName, grade: cleanGrade, plannerModes: modes });
    }}>
      <h1 className="text-xl font-bold">Create your student profile</h1>
      <label className="block text-sm font-semibold">Student name<Input className="mt-1" autoComplete="name" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} /></label>
      <label className="block text-sm font-semibold">Class or grade<Input className="mt-1" required maxLength={100} value={grade} onChange={(event) => setGrade(event.target.value)} /></label>
      <PlannerModePicker value={modes} onChange={setModes} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!cleanName || !cleanGrade || !modes.length}>Save profile</Button>
        <SignOutButton />
      </div>
    </form>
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
