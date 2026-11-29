import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  BookOpenCheck,
  CalendarDays,
  ClipboardCheck,
  LayoutDashboard,
  ListTodo,
  Settings,
  Sparkles,
  Upload,
  UserCheck,
  Timer,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { ActiveView } from '@/types/scheduler';
import { useScheduler } from '@/store/SchedulerContext';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { useAccount } from '@/store/AccountContext';
import { cn } from '@/utils/cn';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenPdfImport: () => void;
}

const SIDEBAR_STORAGE_KEY = 'scheduler_sidebar_collapsed';
const PDF_PROMO_STORAGE_KEY = 'scheduler_pdf_promo_dismissed';

export function Sidebar({ mobileOpen, onCloseMobile, onOpenPdfImport }: SidebarProps) {
  const { activeView, setActiveView, studentStudyDays, studentTests, activeStudent, plannerModes } = useScheduler();
  const account = useAccount();
  const hasActivePlanner = Boolean(activeStudent.plannerName || studentStudyDays.length || studentTests.length);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [pdfPromoDismissed, setPdfPromoDismissed] = useState(() => {
    try { return localStorage.getItem(PDF_PROMO_STORAGE_KEY) === 'true'; }
    catch { return false; }
  });

  const dismissPdfPromo = () => {
    setPdfPromoDismissed(true);
    try { localStorage.setItem(PDF_PROMO_STORAGE_KEY, 'true'); }
    catch { /* Keep the dismissal for this visit. */ }
  };
  const drawer = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = drawer.current;
    if (!mobileOpen || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [mobileOpen]);

  const toggleCollapsed = () => {
    setCollapsed((value) => {
      const next = !value;
      try { localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next)); } catch { /* ignore */ }
      return next;
    });
  };

  const catchUpCount = studentStudyDays.filter(
    (d) => d.status === 'incomplete' && !d.catchUpCompleted
  ).length;
  const menuItems: Array<{
    id: ActiveView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    {
      id: 'planner',
      label: 'Daily Planner',
      icon: CalendarDays,
      badge: catchUpCount > 0 ? catchUpCount : undefined,
    },
    { id: 'todos', label: 'To-Do List', icon: ListTodo },
    { id: 'focus', label: 'Focus Timer', icon: Timer },
    {
      id: 'attendance',
      label: 'Attendance',
      icon: UserCheck,
    },
    {
      id: 'tests',
      label: 'Test Tracker',
      icon: ClipboardCheck,
    },
  ];

  const handleSelect = (view: ActiveView) => {
    setActiveView(view);
    onCloseMobile();
  };

  const navContent = (compact: boolean, mobile: boolean) => (
    <div className={cn('flex h-full flex-col justify-between gap-5 overflow-y-auto bg-[#FAEDCD] border-r border-[#E6DEC5] dark:bg-bg-card dark:border-border-subtle py-5 transition-all duration-200', compact ? 'px-2.5' : 'px-4')}>
      <div>
        {/* Brand Header */}
        <div className={cn('flex items-center mb-6', compact ? 'justify-center px-0' : 'justify-between px-2')}>
          <div className={cn("flex items-center gap-2.5", compact && "lg:hidden")}>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#3A422E] text-[#FEFAE0] dark:bg-bg-elevated dark:border dark:border-border-subtle shadow-sm">
              <BookOpenCheck className="h-5 w-5 text-[#CCD5AE] dark:text-accent-secondary" />
            </div>
            {!compact && <div>
              <span className="text-lg font-extrabold tracking-tight text-[#2B2D26] dark:text-text-primary">
                Scheduler
              </span>
              <p className="text-[11px] font-medium text-[#6B705C] dark:text-text-secondary -mt-0.5">
                Study & Analytics
              </p>
            </div>}
          </div>
          {mobile && <button
            type="button"
            onClick={onCloseMobile}
            className="grid size-11 place-items-center rounded-full text-[#6B705C] hover:bg-[#E9EDC9] dark:text-text-secondary dark:hover:bg-bg-elevated"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>}
          {!mobile && <button
            type="button"
            onClick={toggleCollapsed}
            className="grid size-11 place-items-center rounded-full text-[#6B705C] hover:bg-[#E9EDC9] dark:text-text-secondary dark:hover:bg-bg-elevated"
            aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {compact ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
          </button>}
        </div>

        {/* Menu Group */}
        <nav aria-label="Workspace" className="space-y-1.5">
          {!compact && <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-[#6B705C]/80 dark:text-text-secondary mb-2">
            Menu
          </p>}
          {menuItems.filter(({ id }) => (id !== 'planner' && id !== 'todos') || plannerModes.includes(id)).map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                title={compact ? item.label : undefined}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'group relative flex min-h-11 w-full items-center rounded-2xl py-2.5 text-sm font-semibold transition-all',
                  compact ? 'justify-center px-2' : 'justify-between px-3.5',
                  isActive
                    ? 'bg-white text-[#2B2D26] shadow-soft dark:bg-bg-elevated dark:text-text-primary'
                    : 'text-[#6B705C] hover:bg-[#E9EDC9]/70 hover:text-[#2B2D26] dark:text-text-secondary dark:hover:bg-bg-elevated/65 dark:hover:text-text-primary'
                )}
              >
                {isActive && (
                  <span className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-[#D4A373] dark:bg-accent-primary" />
                )}
                <span className={cn('flex items-center', compact ? '' : 'gap-3')}>
                  <Icon
                    className={cn(
                      'h-[18px] w-[18px] transition-colors',
                      isActive
                        ? 'text-[#3A422E] dark:text-accent-primary'
                        : 'text-[#6B705C] group-hover:text-[#2B2D26] dark:text-text-secondary dark:group-hover:text-text-primary'
                    )}
                  />
                  {!compact && item.label}
                </span>
                {!compact && item.badge !== undefined && (
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-[11px] font-bold',
                      isActive
                        ? 'bg-[#D4A373]/25 text-[#2B2D26] dark:bg-[var(--accent-primary-tint)] dark:text-accent-primary'
                        : 'bg-[#3A422E] text-[#FEFAE0] dark:bg-accent-primary dark:text-bg-main'
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* General Group */}
        <div className="mt-6 space-y-1.5">
          {!compact && <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-[#6B705C]/80 dark:text-text-secondary mb-2">
            General
          </p>}
          <button
            type="button"
            onClick={() => handleSelect('settings')}
            title={compact ? 'Settings' : undefined}
            aria-label="Settings"
            aria-current={activeView === 'settings' ? 'page' : undefined}
            className={cn(
              'group relative flex min-h-11 w-full items-center rounded-2xl py-2.5 text-sm font-semibold transition-all',
              compact ? 'justify-center px-2' : 'gap-3 px-3.5',
              activeView === 'settings'
                ? 'bg-white text-[#2B2D26] shadow-soft dark:bg-bg-elevated dark:text-text-primary'
                : 'text-[#6B705C] hover:bg-[#E9EDC9]/70 hover:text-[#2B2D26] dark:text-text-secondary dark:hover:bg-bg-elevated/65 dark:hover:text-text-primary'
            )}
          >
            {activeView === 'settings' && (
              <span className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-[#D4A373] dark:bg-accent-primary" />
            )}
            <Settings className="h-[18px] w-[18px]" />
            {!compact && 'Settings'}
          </button>
        </div>
      </div>

      <footer className="space-y-3">
        {!hasActivePlanner && !pdfPromoDismissed && <div className={cn('relative overflow-hidden rounded-[20px] bg-gradient-to-br from-[#2B2D26] via-[#3A422E] to-[#4E593F] dark:from-[#22271E] dark:via-bg-elevated dark:to-[#333A2E] dark:border dark:border-border-subtle text-[#FEFAE0] shadow-card', compact ? 'w-full p-1' : 'p-4')}>
          <div className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-[#CCD5AE]/15 blur-xl" />
          <div className={cn('relative flex items-center', compact ? 'justify-center' : 'justify-between gap-1 -mt-2 -mr-2')}>
            {!compact && <span className="flex items-center gap-2 text-xs font-semibold text-[#CCD5AE] dark:text-accent-secondary">
              <Sparkles className="size-3.5 shrink-0" />Smart PDF Sync
            </span>}
            <button type="button" onClick={dismissPdfPromo} aria-label="Dismiss Smart PDF Sync" title="Dismiss Smart PDF Sync"
              className="grid size-11 shrink-0 place-items-center rounded-full text-[#FEFAE0] hover:bg-white/15">
              <X className="size-4" />
            </button>
          </div>
          {!compact && <p className="text-xs leading-relaxed text-[#FEFAE0]/85 dark:text-text-secondary mb-3">
            Drop your timetable PDF to auto-populate daily topics and test dates.
          </p>}
          <button
            type="button"
            aria-label="Import Schedule PDF"
            title={compact ? 'Import Schedule PDF' : undefined}
            onClick={() => {
              onOpenPdfImport();
              onCloseMobile();
            }}
            className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full bg-[#D4A373] px-3 py-2 text-xs font-bold text-[#2B2D26] hover:bg-[#DFB285] dark:bg-accent-primary dark:text-bg-main dark:hover:bg-accent-hover transition-colors"
          >
            <Upload className="h-3.5 w-3.5" />
            {!compact && 'Import Schedule PDF'}
          </button>
        </div>}
        {account && <div className={cn('w-full border-t border-border-subtle pt-2', compact && 'text-center')}>
          {!compact && <p className="truncate px-2 text-xs font-semibold text-text-secondary" title={account.session.user.email}>
            {account.session.user.email}
          </p>}
          <SignOutButton compact={compact} />
        </div>}
      </footer>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Non-Scrollable Sidebar */}
      <aside className={cn('hidden lg:block lg:shrink-0 lg:h-full lg:overflow-hidden transition-[width] duration-200 motion-reduce:transition-none', collapsed ? 'lg:w-20' : 'lg:w-64')}>
        {navContent(collapsed, false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <dialog id="mobile-navigation" ref={drawer} aria-label="Navigation"
          onCancel={(event) => { event.preventDefault(); onCloseMobile(); }}
          onClick={(event) => { if (event.target === event.currentTarget) onCloseMobile(); }}
          className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 text-text-primary backdrop:bg-[#2B2D26]/45 lg:hidden">
          <aside className="mobile-nav-panel relative h-full w-72 max-w-[86vw] shadow-2xl">
            {navContent(false, true)}
          </aside>
        </dialog>
      )}
    </>
  );
}
