import { notifyUpcoming } from '@/services/workspaceNotifications';
import { isReviewUseCase } from '@/services/workspaceModes';
import { getWorkspacePages } from './workspacePages';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { WorkspaceLoading } from '@/components/auth/WorkspaceLoading';
import { Button } from '@/components/ui/Primitives';
import { useScheduler } from '@/store/SchedulerContext';
import { Sidebar } from '@/components/layout/Sidebar';
import { MobileNavigation } from './MobileNavigation';
import { TopBar } from '@/components/layout/TopBar';
import { PlannerView, type SessionRequest } from '@/components/planner/PlannerView';
import { WeeklyPlannerModal } from '@/components/planner/WeeklyPlannerView';
import { FocusTimerView } from '@/components/focus/FocusTimerView';
import { AttendanceView } from '@/components/attendance/AttendanceView';
import { ReviewTrackerView } from '@/components/tests/ReviewTrackerView';
import { TestTrackerView } from '@/components/tests/TestTrackerView';
import { TodoView } from '@/components/todos/TodoView';
import { SettingsView } from '@/components/settings/SettingsView';
import { timetableDays } from '@/services/timetable';
import { timetableFor, timetableModeFor } from '@/services/timetableModes';
import type { StudyDayItem } from '@/types/scheduler';
import { getDayName } from '@/utils/dateUtils';

import { SearchNavigationContext, type SearchRequest } from './searchNavigation';

const DashboardView = lazy(async () => ({
  default: (await import('@/components/dashboard/DashboardView')).DashboardView,
}));

const AppChangesLog = lazy(() => import('./AppChangesLog'));

const SyllabusView = lazy(() => import('@/components/syllabus/SyllabusView'));
const TimetableView = lazy(() => import('@/components/timetable/TimetableView'));

const UserGuideView = lazy(async () => ({
  default: (await import('@/components/layout/UserGuideView')).UserGuideView,
}));

export function SchedulerShell() {
  const { activeStudent, activeView, setActiveView, plannerModes, hasAcademicTracking, useCase, isViewAvailable, undoNotice, dismissUndo, db, today, workspaceGeneration } = useScheduler();
  useEffect(() => {
    if (!db.settings.browserNotifications) return;
    const remind = () => void notifyUpcoming(db.tests, today);
    remind();
    window.addEventListener('focus', remind);
    return () => window.removeEventListener('focus', remind);
  }, [db.settings.browserNotifications, db.tests, today]);
  const contentScroll = useRef<HTMLDivElement>(null);
  const mainContent = useRef<HTMLElement>(null);
  const previousView = useRef(activeView);
  const lastWorkspaceView = useRef(activeView);
  const settingsOpen = activeView === 'settings';
  const [focusLockActive, setFocusLockActive] = useState(false);
  const [changesOpen, setChangesOpen] = useState(false);
  const [weeklyPlannerOpen, setWeeklyPlannerOpen] = useState(false);
  const [sessionRequest, setSessionRequest] = useState<SessionRequest | null>(null);
  const clearSessionRequest = useCallback(() => setSessionRequest(null), []);
  const openChanges = () => setChangesOpen(true);
  const openWeeklyPlanner = () => setWeeklyPlannerOpen(true);
  const [searchRequest, setSearchRequest] = useState<SearchRequest | null>(null);
  const completeSearchRequest = useCallback((request: SearchRequest) => {
    setSearchRequest((current) => current === request ? null : current);
  }, []);
  const openDestination = (destination: { view: typeof activeView } | SearchRequest) => {
    setActiveView(destination.view);
    if ('kind' in destination) setSearchRequest(destination);
    else {
      setSearchRequest(null);
      mainContent.current?.focus({ preventScroll: true });
      contentScroll.current?.scrollTo(0, 0);
    }
  };

  const openWeeklyDate = (date: string, view: 'planner' | 'timetable' = 'planner') => {
    setWeeklyPlannerOpen(false);
    contentScroll.current?.scrollTo(0, 0);
    openDestination({ view, kind: 'date', date });
  };

  const openWeeklySession = ({ date, timetable }: StudyDayItem) => {
    if (timetable && isViewAvailable('timetable')) {
      const mode = timetableModeFor(useCase);
      const weekday = getDayName(timetable.date);
      if (timetable.mode === mode && timetableDays(timetableFor(activeStudent.timetable, mode)).some((day) => day === weekday)) {
        openWeeklyDate(timetable.date, 'timetable');
        return;
      }
    }
    openWeeklyDate(date);
  };

  const addWeeklySession = (date: string, subject: string) => {
    setSessionRequest({ date, subject });
    setWeeklyPlannerOpen(false);
    setActiveView('planner');
  };

  useLayoutEffect(() => {
    const leavingSettings = previousView.current === 'settings' && activeView !== 'settings';
    const viewChanged = previousView.current !== activeView;
    previousView.current = activeView;
    if (activeView !== 'settings') lastWorkspaceView.current = activeView;
    const mobile = window.matchMedia('(width < 1024px)').matches;
    if (mobile || settingsOpen || leavingSettings) contentScroll.current?.scrollTo(0, 0);
    if ((leavingSettings || viewChanged) && !document.querySelector('dialog[open]') && !mainContent.current?.contains(document.activeElement)) mainContent.current?.focus({ preventScroll: true });
    if (!mobile) return;
    if (!viewChanged || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const transition = mainContent.current?.animate(
      [{ opacity: .8, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }],
      { duration: 200, easing: 'cubic-bezier(.2, .75, .25, 1)' },
    );
    return () => transition?.cancel();
  }, [activeView, settingsOpen]);
  useEffect(() => {
    if (!undoNotice || focusLockActive) return;
    const undoFromKeyboard = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : undefined;
      if (event.defaultPrevented || event.isComposing || event.repeat || event.shiftKey || event.altKey
        || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z'
        || target?.closest('input, textarea, select, [contenteditable="true"]') || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      undoNotice.undo();
    };
    window.addEventListener('keydown', undoFromKeyboard);
    return () => window.removeEventListener('keydown', undoFromKeyboard);
  }, [undoNotice, focusLockActive]);
  const pageTitle = getWorkspacePages(useCase, plannerModes, hasAcademicTracking, activeStudent.hiddenWorkspaceViews).find(({ id }) => id === activeView)?.label;
  useLayoutEffect(() => {
    if (pageTitle) document.title = `${pageTitle} | Scheduler.ai`;
    return () => { document.title = 'Scheduler.ai'; };
  }, [pageTitle]);


  return (
    <SearchNavigationContext.Provider value={{ request: searchRequest, complete: completeSearchRequest }}>
      <div className="mobile-app flex h-dvh overflow-hidden bg-[#FEFAE0] text-[#2B2D26] dark:bg-bg-main dark:text-text-primary">
        {!settingsOpen && !focusLockActive && <Sidebar />}

        <div className="flex flex-1 flex-col min-w-0 h-full overflow-hidden">
          {!settingsOpen && !focusLockActive && <TopBar changesOpen={changesOpen} onOpenChanges={openChanges}
            onOpenWeeklyPlanner={openWeeklyPlanner} onSearchNavigate={openDestination} />}

          <div ref={contentScroll} className="workspace-scroll min-h-0 flex-1 overflow-y-auto">
            <main ref={mainContent} tabIndex={-1} className={settingsOpen ? 'h-full' : 'px-3 py-4 sm:px-7 sm:py-6 max-w-[1440px] w-full mx-auto'}>
              {activeView === 'dashboard' && (
                <Suspense fallback={<div className="fixed inset-0 z-30"><WorkspaceLoading /></div>}>
                  <DashboardView
                    onNavigate={openDestination}
                    onOpenWeeklyPlanner={openWeeklyPlanner}
                    onAddSession={addWeeklySession}
                    onOpenSession={openWeeklySession}
                  />
                </Suspense>
              )}
              {activeView === 'planner' && (
                <PlannerView
                  onOpenWeeklyPlanner={openWeeklyPlanner}
                  sessionRequest={sessionRequest}
                  onSessionRequestHandled={clearSessionRequest}
                />
              )}
              {activeView === 'todos' && <TodoView key={`todos:${activeStudent.id}`} />}
              {activeView === 'syllabus' && useCase === 'study' && <Suspense fallback={<p role="status">Opening Syllabus Tracker…</p>}>
                <SyllabusView key={activeStudent.id} />
              </Suspense>}
              {activeView === 'timetable' && <Suspense fallback={<p role="status">Opening Timetable Studio…</p>}>
                <TimetableView key={activeStudent.id + useCase} />
              </Suspense>}
              <FocusTimerView pageTitle={pageTitle ?? 'Timer'} key={`focus:${activeStudent.id}:${workspaceGeneration}`} visible={activeView === 'focus'} onFocusLockChange={setFocusLockActive} />
              {activeView === 'attendance' && <AttendanceView key={`attendance:${activeStudent.id}`} />}
              {activeView === 'tests' && (isReviewUseCase(useCase)
                ? <ReviewTrackerView key={activeStudent.id} /> : <TestTrackerView key={activeStudent.id} />)}
              {activeView === 'settings' && (
                <SettingsView onOpenChanges={openChanges} key={`settings:${activeStudent.id}`} onBack={() =>
                  setActiveView(lastWorkspaceView.current !== 'settings' && isViewAvailable(lastWorkspaceView.current)
                    ? lastWorkspaceView.current : 'dashboard')} />
              )}
              {activeView === 'guide' && (
                <Suspense fallback={<p role="status" className="text-sm text-text-secondary">Opening User Guide…</p>}>
                  <UserGuideView onOpenWeeklyPlanner={openWeeklyPlanner} />
                </Suspense>
              )}
            </main>
          </div>
          {!settingsOpen && !focusLockActive && <MobileNavigation onOpenChanges={openChanges} />}
        </div>

        <div className="sr-only" role="status">{undoNotice && undoNotice.message + ' Undo available for six seconds.'}</div>
        {undoNotice && <div className="fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-40 mx-auto flex w-fit max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-xl border border-border-subtle bg-bg-card px-3 py-1.5 shadow-xl lg:bottom-6">
          <span aria-hidden="true" className="min-w-0 break-words text-sm font-semibold">{undoNotice.message}</span>
          <Button size="sm" variant="outline" title="Undo last change (Ctrl+Z or ⌘Z)" aria-keyshortcuts="Control+Z Meta+Z" onClick={() => { undoNotice.undo(); mainContent.current?.focus({ preventScroll: true }); }}>Undo</Button>
          <span key={undoNotice.sequence} aria-hidden="true" className="undo-time" />
          <Button size="sm" variant="ghost" aria-label="Dismiss notification"
            onClick={() => { dismissUndo(); mainContent.current?.focus({ preventScroll: true }); }}>×</Button>
        </div>}

        {changesOpen && <Suspense fallback={<p role="status" className="sr-only">Opening App Changes Log…</p>}>
          <AppChangesLog onClose={() => setChangesOpen(false)} />
        </Suspense>}
        <WeeklyPlannerModal open={weeklyPlannerOpen && plannerModes.includes('planner')}
          onClose={() => setWeeklyPlannerOpen(false)} onAddSession={addWeeklySession}
          onOpenDate={openWeeklyDate} onOpenSession={openWeeklySession} />
      </div>
    </SearchNavigationContext.Provider>
  );
}
