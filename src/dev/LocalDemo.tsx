import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { LocalSignOutContext } from '@/components/auth/SignOutButton';
import { SchedulerShell } from '@/components/layout/SchedulerShell';
import { Button } from '@/components/ui/Primitives';
import { SchedulerProvider } from '@/store/SchedulerContext';
import { useTheme } from '@/store/ThemeContext';
import { addDemoStudioSamples, addDemoSyllabus, seedDemo } from './demoSeed';
import type { SchedulerDatabase } from '@/types/scheduler';

const storageKey = 'scheduler_demo_state';

function readDemo(): SchedulerDatabase | null {
  if (window.location.pathname !== '/app') return null;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as SchedulerDatabase | null;
    if (!saved?.students?.length || !Array.isArray(saved.studyDays) || !saved.settings) return null;
    const demo = saved.students.find(({ id }) => id === 'demo-student');
    if (demo) addDemoStudioSamples(demo.timetable ??= { rows: [] });
    addDemoSyllabus(saved);
    return saved;
  } catch {
    return null;
  }
}

export default function LocalDemo({ renderApp }: { renderApp: (signInExtra: ReactNode) => ReactNode }) {
  const [db, setDbState] = useState(readDemo);
  const current = useRef(db);
  const setDb = (next: SchedulerDatabase | null) => {
    current.current = next;
    setDbState(next);
  };
  const updateDb = useCallback((update: (previous: SchedulerDatabase) => SchedulerDatabase) => {
    if (!current.current) return;
    const next = update(current.current);
    current.current = next;
    setDbState(next);
  }, []);
  const { restoreWorkspaceTheme } = useTheme();
  useEffect(() => restoreWorkspaceTheme(db?.theme), [db?.theme, restoreWorkspaceTheme]);

  useEffect(() => {
    if (!db) return;
    try { localStorage.setItem(storageKey, JSON.stringify(db)); }
    catch { /* The demo can still run in memory. */ }
  }, [db]);

  const signIn = () => {
    window.history.replaceState(null, '', '/app');
    setDb(seedDemo());
  };
  const signOut = () => {
    try { localStorage.removeItem(storageKey); } catch { /* Storage may be unavailable. */ }
    window.history.replaceState(null, '', '/login');
    setDb(null);
  };

  if (!db) return renderApp(<Button type="button" variant="outline" className="w-full" onClick={signIn}>Demo Sign-In (Local Testing Only)</Button>);

  return <LocalSignOutContext.Provider value={signOut}>
    <SchedulerProvider workspace={{ db, isolated: true, setDb: updateDb }}>
      <SchedulerShell />
    </SchedulerProvider>
  </LocalSignOutContext.Provider>;
}
