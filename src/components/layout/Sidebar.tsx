import { useRef, useState } from 'react';
import {
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { ActiveView } from '@/types/scheduler';
import { useScheduler } from '@/store/SchedulerContext';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { SchedulerLogo } from '@/components/ui/SchedulerLogo';
import { useAccount } from '@/store/AccountContext';
import { getWorkspacePages } from './workspacePages';
import { cn } from '@/utils/cn';

const SIDEBAR_WIDTH_KEY = 'scheduler_sidebar_width';
const minSidebarWidth = 208;
const maxSidebarWidth = 400;
const defaultSidebarWidth = 256;
const clampWidth = (width: number) => Math.min(maxSidebarWidth, Math.max(minSidebarWidth, width));

function storedWidth(key: string, fallback: number) {
  try {
    const saved = Number(localStorage.getItem(key));
    return Number.isFinite(saved) && saved > 0 ? clampWidth(saved) : fallback;
  } catch { return fallback; }
}

const SIDEBAR_STORAGE_KEY = 'scheduler_sidebar_collapsed';

export function Sidebar() {
  const { activeStudent, activeView, setActiveView, studentStudyDays, plannerModes, workspaceLabels, useCase, hasAcademicTracking, isolated } = useScheduler();
  const account = useAccount();
  const drag = useRef<{ x: number; width: number; latest: number }>();
  const [resizing, setResizing] = useState(false);
  const [width, setWidth] = useState(() => storedWidth(SIDEBAR_WIDTH_KEY, defaultSidebarWidth));
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const toggleCollapsed = () => {
    setCollapsed((value) => {
      const next = !value;
      try { if (!isolated) localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next)); } catch { /* ignore */ }
      return next;
    });
  };

  const catchUpCount = studentStudyDays.filter(
    (d) => d.status === 'incomplete' && !d.catchUpCompleted
  ).length;
  const pages = getWorkspacePages(useCase, plannerModes, hasAcademicTracking, activeStudent.hiddenWorkspaceViews);

  const handleSelect = (view: ActiveView) => {
    setActiveView(view);
  };

  const navContent = (compact: boolean) => (
    <div className={cn('flex h-full flex-col justify-between gap-5 overflow-y-auto overflow-x-hidden bg-[#FAEDCD] border-r border-[#E6DEC5] dark:bg-bg-card dark:border-border-subtle py-5', compact ? 'px-2.5' : 'px-3.5')}>
      <div>
        {/* Brand Header */}
        <div className={cn('mb-6 flex items-center gap-2', compact ? 'flex-col' : 'justify-between')}>
          <a
            href={account ? '/app' : '/'}
            aria-label={account ? 'Scheduler.ai dashboard' : 'Scheduler.ai home'}
            className="flex min-w-0 items-center gap-2"
            onClick={(event) => {
              if (!account || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
              event.preventDefault();
              handleSelect('dashboard');
            }}
          >
            <SchedulerLogo size={compact ? 40 : 36} />
            {!compact && <div className="min-w-0">
              <span className="block truncate text-base font-extrabold leading-tight tracking-tight text-[#2B2D26] dark:text-text-primary">
                Scheduler.ai
              </span>
              <p className="mt-0.5 text-[11px] font-medium leading-tight text-[#6B705C] dark:text-text-secondary">
                {workspaceLabels.label}
              </p>
            </div>}
          </a>
          <button
            type="button"
            onClick={toggleCollapsed}
            className="grid size-11 shrink-0 place-items-center rounded-full text-[#6B705C] hover:bg-[#E9EDC9] dark:text-text-secondary dark:hover:bg-bg-elevated"
            aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {compact ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
          </button>
        </div>

        <nav aria-label="Workspace" className="space-y-6">
          {[
            { title: 'Menu', items: pages.filter(({ id }) => id !== 'settings' && id !== 'guide') },
            { title: 'General', items: pages.filter(({ id }) => id === 'settings') },
          ].map(({ title, items }) => (
            <div key={title} className="space-y-1.5">
              {!compact && <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-[#6B705C]/80 dark:text-text-secondary">
                {title}
              </p>}
              {items.map(({ id, icon: Icon, label }) => {
                const isActive = activeView === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelect(id)}
                    title={compact ? label : undefined}
                    aria-label={label}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'group relative flex min-h-11 w-full items-center rounded-2xl py-2.5 text-left text-sm font-semibold leading-snug transition-colors',
                      compact ? 'justify-center px-2' : 'gap-2.5 px-3',
                      isActive
                        ? 'bg-white text-[#2B2D26] shadow-soft dark:bg-bg-elevated dark:text-text-primary'
                        : 'text-[#6B705C] hover:bg-[#E9EDC9]/70 hover:text-[#2B2D26] dark:text-text-secondary dark:hover:bg-bg-elevated/65 dark:hover:text-text-primary'
                    )}
                  >
                    {isActive && (
                      <span className="absolute bottom-2.5 left-0 top-2.5 w-1 rounded-r-full bg-[#D4A373] dark:bg-accent-primary" />
                    )}
                    <Icon aria-hidden="true" className={cn(
                      'h-[18px] w-[18px] shrink-0 transition-colors',
                      isActive
                        ? 'text-[#3A422E] dark:text-accent-primary'
                        : 'text-[#6B705C] group-hover:text-[#2B2D26] dark:text-text-secondary dark:group-hover:text-text-primary'
                    )} />
                    {!compact && <span className="min-w-0 flex-1 break-words">{label}</span>}
                    {!compact && id === 'planner' && catchUpCount > 0 && (
                      <span className={cn(
                        'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold',
                        isActive
                          ? 'bg-[#D4A373]/25 text-[#2B2D26] dark:bg-[var(--accent-primary-tint)] dark:text-accent-primary'
                          : 'bg-[#3A422E] text-[#FEFAE0] dark:bg-accent-primary dark:text-bg-main'
                      )}>
                        {catchUpCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      <footer className="space-y-3">
        {(account || isolated) && <div className={cn('w-full border-t border-border-subtle pt-2', compact && 'text-center')}>
          {account && !compact && <p className="truncate px-2 text-xs font-semibold text-text-secondary" title={account.session.user.email}>
            {account.session.user.email}
          </p>}
          <SignOutButton compact={compact} />
        </div>}
      </footer>
    </div>
  );

  const renderResizeHandle = () => {
    const save = (value: number) => {
      const next = clampWidth(value);
      setWidth(next);
      try {
        if (!isolated) localStorage.setItem(SIDEBAR_WIDTH_KEY, String(next));
      } catch { /* Storage is optional. */ }
    };
    return <div role="separator" tabIndex={0} aria-label="Resize sidebar" aria-orientation="vertical"
      aria-valuemin={minSidebarWidth} aria-valuemax={maxSidebarWidth} aria-valuenow={width} aria-controls="desktop-sidebar"
      title="Drag or use left and right arrow keys to resize"
      className="group absolute inset-y-0 -right-1.5 z-20 grid w-3 touch-none cursor-col-resize place-items-center hover:bg-accent-primary/30 focus-visible:bg-accent-primary/40 focus-visible:outline-none active:bg-accent-primary/40"
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary) return;
        const actual = Math.round(event.currentTarget.parentElement?.getBoundingClientRect().width ?? width);
        drag.current = { x: event.clientX, width: actual, latest: actual };
        event.currentTarget.setPointerCapture(event.pointerId);
        setResizing(true);
      }}
      onPointerMove={(event) => {
        if (!drag.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
        const next = clampWidth(drag.current.width + event.clientX - drag.current.x);
        drag.current.latest = next;
        setWidth(next);
      }}
      onLostPointerCapture={() => {
        if (!drag.current) return;
        save(drag.current.latest);
        drag.current = undefined;
        setResizing(false);
      }}
      onDoubleClick={() => save(defaultSidebarWidth)}
      onKeyDown={(event) => {
        const moves: Record<string, number> = {
          ArrowLeft: width - 16, ArrowRight: width + 16, Home: minSidebarWidth, End: maxSidebarWidth,
        };
        const next = moves[event.key];
        if (typeof next !== 'number') return;
        event.preventDefault();
        save(next);
      }}>
      <span aria-hidden="true" className="h-8 w-1 rounded-full bg-[#9A907A] dark:bg-accent-secondary" />
    </div>;
  };

  return (
    <aside id="desktop-sidebar" style={{ width: collapsed ? 80 : width }}
      className={cn('relative hidden h-full shrink-0 lg:block', resizing && 'select-none')}>
      {navContent(collapsed)}
      {!collapsed && renderResizeHandle()}
    </aside>
  );
}
