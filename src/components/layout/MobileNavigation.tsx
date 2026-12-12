import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Ellipsis, History } from 'lucide-react';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { Modal } from '@/components/ui/Primitives';
import { useScheduler } from '@/store/SchedulerContext';
import type { ActiveView } from '@/types/scheduler';
import { cn } from '@/utils/cn';
import { getMobileShortcutPages, getMobileTabs } from './mobileTabs';
import { getWorkspacePages } from './workspacePages';

const tabLabels = {
  dashboard: 'Dashboard',
  planner: { study: 'Planner', work: 'Planner', personal: 'Daily Plan', custom: 'Planner' },
  attendance: { study: 'Attendance', work: 'Work Log', personal: 'Check-ins', custom: 'Check-in' },
  todos: 'To-do',
  focus: 'Timer',
  timetable: 'Timetable',
  syllabus: 'Syllabus',
  tests: { study: 'Tests', work: 'Reviews', personal: 'Tests', custom: 'Milestones' },
  guide: 'Guide',
} as const;

const moreRowStyle = 'flex min-h-12 w-full items-center justify-start gap-3 rounded-2xl px-3 py-2 text-left text-sm font-semibold transition-colors focus-visible:outline-offset-[-2px] [&>svg]:size-5 [&>svg]:shrink-0';

export function MobileNavigation({ onOpenChanges }: { onOpenChanges: () => void }) {
  const { activeStudent, activeView, setActiveView, useCase, plannerModes, hasAcademicTracking } = useScheduler();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreButton = useRef<HTMLButtonElement>(null);
  const pages = getWorkspacePages(useCase, plannerModes, hasAcademicTracking, activeStudent.hiddenWorkspaceViews);
  const tabs = getMobileTabs(getMobileShortcutPages(pages), activeStudent.mobileShortcuts);
  const morePages = pages.filter(({ id }) => !tabs.some((page) => page.id === id));
  const settings = morePages.find(({ id }) => id === 'settings');
  const moreActive = morePages.some(({ id }) => id === activeView);
  const activeTab = moreActive || moreOpen ? tabs.length : tabs.findIndex(({ id }) => id === activeView);

  useEffect(() => {
    if (!moreOpen) return;
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => { if (desktop.matches) setMoreOpen(false); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => {
      desktop.removeEventListener('change', closeOnDesktop);
      if (!desktop.matches) moreButton.current?.focus({ preventScroll: true });
    };
  }, [moreOpen]);

  const selectPage = (view: ActiveView) => {
    setMoreOpen(false);
    setActiveView(view);
  };

  const tabStyle = (active: boolean) => cn(
    'mobile-glass-tab relative flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-1 rounded-full px-0.5 py-1 text-[10px] font-semibold leading-tight transition-colors focus-visible:outline-offset-[-2px]',
    active ? 'text-success-text' : 'text-text-secondary hover:text-text-primary',
  );

  const renderMorePage = ({ id, label, icon: Icon }: (typeof pages)[number]) => (
    <button key={id} type="button" aria-current={activeView === id ? 'page' : undefined}
      onClick={() => selectPage(id)}
      className={cn(moreRowStyle, activeView === id
        ? 'bg-success-bg text-success-text'
        : 'text-text-primary hover:bg-bg-elevated/80')}>
      <Icon aria-hidden="true" />
      <span>{label}</span>
    </button>
  );

  return (
    <>
      <nav aria-label="Mobile workspace" className="mobile-glass-nav relative grid shrink-0 lg:hidden"
        style={{ '--active-tab': activeTab, '--tab-count': tabs.length + 1,
          gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0, 1fr))` } as CSSProperties}>
        {tabs.map(({ id: view, icon: Icon, label }, index) => {
          const shortLabel = tabLabels[view];
          return <button key={view} type="button" aria-label={view === 'focus' ? tabLabels.focus : label}
            aria-current={activeView === view ? 'page' : undefined}
            onClick={() => selectPage(view)} className={tabStyle(activeTab === index)}>
            <Icon size={19} aria-hidden="true" />
            <span>{typeof shortLabel === 'string' ? shortLabel : shortLabel[useCase]}</span>
          </button>;
        })}
        <button ref={moreButton} type="button" aria-label="More features" aria-haspopup="dialog" aria-expanded={moreOpen}
          onClick={() => setMoreOpen(true)} className={tabStyle(moreActive || moreOpen)}>
          <Ellipsis size={21} aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>

      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title="More features"
        maxWidthClass="max-w-sm">
        <nav aria-label="More workspace features" className="grid gap-1">
          {morePages.filter(({ id }) => id !== 'settings').map(renderMorePage)}
          <button type="button" aria-haspopup="dialog" onClick={() => { setMoreOpen(false); onOpenChanges(); }}
            className={cn(moreRowStyle, 'text-text-primary hover:bg-bg-elevated/80')}>
            <History aria-hidden="true" /> <span>App Changes Log</span>
          </button>
        </nav>
        <div className="mt-2 grid gap-1 border-t border-border-subtle/80 pt-2">
          {settings && renderMorePage(settings)}
          <SignOutButton className={cn(moreRowStyle, 'text-text-secondary hover:bg-bg-elevated/80 dark:hover:bg-bg-elevated/80')} />
        </div>
      </Modal>
    </>
  );
}
