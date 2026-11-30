import { getWorkspacePages } from './workspacePages';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { WorkspaceLoading } from '@/components/auth/WorkspaceLoading';
import { useScheduler } from '@/store/SchedulerContext';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';
import { PlannerView, type SessionRequest } from '@/components/planner/PlannerView';
import { WeeklyPlannerModal } from '@/components/planner/WeeklyPlannerView';
import { FocusTimerView } from '@/components/focus/FocusTimerView';
import { AttendanceView } from '@/components/attendance/AttendanceView';
import { ReviewTrackerView } from '@/components/tests/ReviewTrackerView';
import { TestTrackerView } from '@/components/tests/TestTrackerView';
import { TodoView } from '@/components/todos/TodoView';
import { SettingsView } from '@/components/settings/SettingsView';

const DashboardView = lazy(async () => ({
  default: (await import('@/components/dashboard/DashboardView')).DashboardView,
}));

const PdfImportModal = lazy(async () => ({
  default: (await import('@/components/planner/PdfImportModal')).PdfImportModal,
}));

const UserGuideView = lazy(async () => ({
  default: (await import('@/components/layout/UserGuideView')).UserGuideView,
}));

export function SchedulerShell() {
  const { activeStudent, activeView, setActiveView, plannerModes, pdfEnabled, workspaceLabels, useCase } = useScheduler();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [weeklyPlannerOpen, setWeeklyPlannerOpen] = useState(false);
  const [sessionRequest, setSessionRequest] = useState<SessionRequest | null>(null);
  const [importToast, setImportToast] = useState<string | null>(null);
  const clearSessionRequest = useCallback(() => setSessionRequest(null), []);

  const addWeeklySession = (date: string, subject: string) => {
    setSessionRequest({ date, subject });
    setWeeklyPlannerOpen(false);
    setActiveView('planner');
  };

  useEffect(() => { setMobileSidebarOpen(false); }, [activeView]);
  const pageTitle = getWorkspacePages(useCase, plannerModes, pdfEnabled).find(({ id }) => id === activeView)?.label;
  useEffect(() => {
    if (pageTitle) document.title = `${pageTitle} | Scheduler`;
    return () => { document.title = 'Scheduler'; };
  }, [pageTitle]);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => { if (desktop.matches) setMobileSidebarOpen(false); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  useEffect(() => {
    if (!importToast) return;
    const timer = window.setTimeout(() => setImportToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [importToast]);

  const handleImported = (summary: { addedDays: number; addedTests: number; skippedDays: number }) => {
    setImportToast(
      useCase === 'study' ? `Imported ${summary.addedDays} study ${
        summary.addedDays === 1 ? 'day' : 'days'
      } and synced ${summary.addedTests} ${
        summary.addedTests === 1 ? 'test' : 'tests'
      } to Test Tracker.${summary.skippedDays ? ` Skipped ${summary.skippedDays} existing schedule rows.` : ''}`
        : `Imported ${summary.addedDays} schedule entries and ${summary.addedTests} ${workspaceLabels.review.toLowerCase()} items. ${summary.skippedDays} skipped.`
    );
    if (plannerModes.includes('planner')) setActiveView('planner');
  };

  return (
    <div className="flex h-dvh overflow-hidden bg-[#FEFAE0] text-[#2B2D26] dark:bg-bg-main dark:text-text-primary">
      <Sidebar
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onOpenPdfImport={() => setPdfModalOpen(true)}
      />

      <div className="flex flex-1 flex-col min-w-0 h-full overflow-hidden">
        <TopBar
          mobileSidebarOpen={mobileSidebarOpen}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          onOpenPdfImport={() => setPdfModalOpen(true)}
        />

        <div className="flex-1 overflow-y-auto">
          <main className="px-3 py-4 sm:px-7 sm:py-6 max-w-[1440px] w-full mx-auto">
            {importToast && !plannerModes.includes('planner') && (
              <p role="status" className="mb-4 rounded-xl bg-success-bg p-3 text-sm font-medium text-success-text">{importToast}</p>
            )}
            {activeView === 'dashboard' && (
              <Suspense fallback={<div className="fixed inset-0 z-30"><WorkspaceLoading /></div>}>
                <DashboardView
                  onOpenPdfImport={() => setPdfModalOpen(true)}
                  onOpenWeeklyPlanner={() => setWeeklyPlannerOpen(true)}
                  onAddSession={addWeeklySession}
                />
              </Suspense>
            )}
            {activeView === 'planner' && (
              <PlannerView
                onOpenPdfImport={() => setPdfModalOpen(true)}
                onOpenWeeklyPlanner={() => setWeeklyPlannerOpen(true)}
                sessionRequest={sessionRequest}
                onSessionRequestHandled={clearSessionRequest}
                importToast={importToast}
              />
            )}
            {activeView === 'todos' && <TodoView key={`todos:${activeStudent.id}`} />}
            <FocusTimerView key={`focus:${activeStudent.id}`} visible={activeView === 'focus'} />
            {activeView === 'attendance' && <AttendanceView key={`attendance:${activeStudent.id}`} />}
            {activeView === 'tests' && (useCase === 'work' || useCase === 'custom' ? <ReviewTrackerView /> : <TestTrackerView />)}
            {activeView === 'settings' && <SettingsView key={`settings:${activeStudent.id}`} onOpenPdfImport={() => setPdfModalOpen(true)} />}
            {activeView === 'guide' && (
              <Suspense fallback={<p role="status" className="text-sm text-text-secondary">Opening User Guide…</p>}>
                <UserGuideView />
              </Suspense>
            )}
          </main>
        </div>
      </div>

      {pdfModalOpen && pdfEnabled && (
        <Suspense fallback={<p role="status" className="fixed bottom-4 right-4 z-50 rounded-xl bg-bg-card p-3 text-sm text-text-primary">Opening PDF import…</p>}>
          <PdfImportModal open onClose={() => setPdfModalOpen(false)} onImported={handleImported} />
        </Suspense>
      )}
      <WeeklyPlannerModal open={weeklyPlannerOpen && plannerModes.includes('planner')}
        onClose={() => setWeeklyPlannerOpen(false)} onAddSession={addWeeklySession} />
    </div>
  );
}
