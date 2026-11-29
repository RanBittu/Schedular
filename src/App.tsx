import { lazy, Suspense, useEffect } from 'react';
import { ThemeProvider } from '@/store/ThemeContext';
import { AccountProvider, useAccountStatus } from '@/store/AccountContext';
const LandingPage = lazy(async () => ({
  default: (await import('@/components/landing/LandingPage')).LandingPage,
}));

const AuthView = lazy(async () => ({
  default: (await import('@/components/auth/AuthView')).AuthView,
}));

const WorkspaceRoute = lazy(async () => {
  const [{ CloudWorkspace }, { SchedulerShell }] = await Promise.all([
    import('@/components/auth/CloudWorkspace'),
    import('@/components/layout/SchedulerShell'),
  ]);
  return { default: () => <CloudWorkspace><SchedulerShell /></CloudWorkspace> };
});

// Existing OAuth and email confirmation links return to the root URL.
const initialUrl = new URL(window.location.href);
const authCallback = ['code', 'token_hash', 'error', 'error_code'].some((key) => initialUrl.searchParams.has(key))
  || /(?:^|[&#])(?:access_token|error|error_code)=/.test(initialUrl.hash);

function AppRoutes() {
  const status = useAccountStatus();
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const home = path === '/' && !authCallback;

  useEffect(() => {
    if (!home && status === 'signed-in' && path !== '/app') {
      window.history.replaceState(window.history.state, '', '/app');
    }
  }, [home, path, status]);

  if (home) {
    return <Suspense fallback={null}><LandingPage signedIn={status === 'signed-in'} local={status === 'local'} /></Suspense>;
  }
  if (status === 'loading') return <p role="status" className="p-8 text-text-secondary">Checking sign-in…</p>;
  return <Suspense fallback={<p role="status" className="p-8 text-text-secondary">Opening Schedular…</p>}>
    {status === 'signed-out' ? <AuthView key={path} initiallyCreating={path === '/signup'} /> : <WorkspaceRoute />}
  </Suspense>;
}

export default function App() {
  return <ThemeProvider><AccountProvider><AppRoutes /></AccountProvider></ThemeProvider>;
}
