import { AddSessionsModal } from '@/components/planner/AddSessionsModal';
import { TodoAddForm } from '@/components/todos/TodoAddForm';
import { SyncStatus } from './SyncStatus';
import { useRef, useState, useEffect } from 'react';
import {
  AlertTriangle,
  Code2,
  BookOpen,
  Check,
  ChevronDown,
  History,
  Moon,
  Plus,
  Sun,
  Trash2,
  UserCog,
  UserPlus,
} from 'lucide-react';
import { StudentProfile } from '@/types/scheduler';
import { useScheduler } from '@/store/SchedulerContext';
import { useTheme } from '@/store/ThemeContext';
import { ProfileAvatar } from '@/components/profile/AvatarPicker';
import { maxProfilesPerAccount, profileLimitMessage } from '@/services/workspaceDefaults';
import { getUseCase, workspaceModes } from '@/services/workspaceModes';
import { CreateProfileForm } from '@/components/profile/CreateProfileForm';
import { StudentProfileModal } from '@/components/profile/StudentProfileModal';
import { Button, Modal } from '@/components/ui/Primitives';
import { cn } from '@/utils/cn';
import { userGuideLabel } from './workspacePages';
import { UniversalSearch } from './UniversalSearch';
import type { SearchResult } from './workspaceSearch';

function developerBuild() {
  const { hostname, port } = window.location;
  if (['localhost', '127.0.0.1', '[::1]'].includes(hostname)) return true;
  const lan = /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)[\d.]+$/.test(hostname)
    || hostname.endsWith('.local') || /^\[(?:fe80|f[cd][\da-f]{2}):/i.test(hostname);
  return Boolean(port && lan);
}

interface TopBarProps {
  changesOpen: boolean;
  onOpenChanges: () => void;
  onOpenWeeklyPlanner: () => void;
  onSearchNavigate: (destination: Extract<SearchResult['destination'], { view: string }>) => void;
}

export function TopBar({ changesOpen, onOpenChanges, onOpenWeeklyPlanner, onSearchNavigate }: TopBarProps) {
  const { isDark, toggleTheme } = useTheme();
  const {
    db,
    activeStudent,
    switchStudent,
    addStudent,
    removeStudent,
    activeView,
    setActiveView,
    setThemePreference,
    workspaceLabels, useCase, today, isViewAvailable, subjectOptions,
  } = useScheduler();

  const [quickAdd, setQuickAdd] = useState<'menu' | 'task' | 'session'>();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [addStudentOpen, setAddStudentOpen] = useState(false);
  const [profileEditor, setProfileEditor] = useState<{ tab: 'profile' | 'planner'; archiveId?: string }>();
  const [studentToDelete, setStudentToDelete] = useState<StudentProfile | null>(null);
  const switcherRef = useRef<HTMLDivElement>(null);
  const switcherButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !switcherRef.current?.contains(event.target)) setSwitcherOpen(false);
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, []);

  const switchTheme = () => {
    toggleTheme();
    setThemePreference(isDark ? 'light' : 'dark');
  };

  const selectSearchResult = (destination: SearchResult['destination']) => {
    setSwitcherOpen(false);
    if ('view' in destination) {
      onSearchNavigate(destination);
      return;
    }
    switch (destination.command) {
      case 'quick-task': setQuickAdd('task'); break;
      case 'quick-session': setQuickAdd('session'); break;
      case 'quick-timer': onSearchNavigate({ view: 'focus' }); break;
      case 'changes': onOpenChanges(); break;
      case 'theme': switchTheme(); break;
      case 'add-profile': setAddStudentOpen(true); break;
      case 'edit-profile': setProfileEditor({ tab: 'profile' }); break;
      case 'planner-management': setProfileEditor({ tab: 'planner' }); break;
      case 'archive': setProfileEditor({ tab: 'planner', archiveId: destination.id }); break;
      case 'weekly': onOpenWeeklyPlanner(); break;
      case 'switch-profile': if (destination.id) switchStudent(destination.id); break;
    }
  };

  return (
    <>
      <header className="scheduler-topbar relative z-20 border-b border-border-subtle">
        <UniversalSearch onSelect={selectSearchResult} />

        <div className="topbar-actions flex min-w-0 items-center gap-1 min-[360px]:gap-2 sm:gap-3">
          <SyncStatus />
          {(isViewAvailable('todos') || isViewAvailable('planner') || isViewAvailable('focus')) &&
            <button type="button" aria-label="Quick add" title="Quick add" aria-haspopup="dialog"
              onClick={() => setQuickAdd('menu')} className="topbar-tool inline-flex lg:hidden">
              <Plus size={18} aria-hidden="true" />
            </button>}
          <div role="group" aria-label="Workspace tools" className="topbar-tool-group">
            <button type="button" onClick={() => setActiveView('guide')}
              aria-label={userGuideLabel} aria-current={activeView === 'guide' ? 'page' : undefined}
              title={userGuideLabel} className="topbar-tool hidden lg:inline-flex">
              <BookOpen size={17} aria-hidden="true" />
            </button>
            <button type="button" onClick={onOpenChanges}
              aria-label="App Changes Log" aria-haspopup="dialog" aria-expanded={changesOpen}
              title="App Changes Log" className="topbar-tool topbar-changes hidden lg:inline-flex">
              <History size={17} aria-hidden="true" />
            </button>
            <button type="button" onClick={switchTheme}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'} className="topbar-tool inline-flex">
              {isDark ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
            </button>
          </div>
          {__SCHEDULER_DEV_SERVER__ && !import.meta.env.PROD && import.meta.env.DEV && developerBuild() &&
            <span className="topbar-dev" title={`Developer Build · ${window.location.hostname} · ${import.meta.env.MODE}`}>
              <Code2 size={14} aria-hidden="true" />
              <span className="sr-only min-[480px]:not-sr-only lg:sr-only xl:not-sr-only">Developer Build</span>
            </span>}
          {/* Multi-Student Switcher */}
          <div ref={switcherRef} className="relative ml-auto shrink-0"
            onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setSwitcherOpen(false); }}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && switcherOpen) { setSwitcherOpen(false); switcherButton.current?.focus(); }
            }}>
            <button
              type="button"
              onClick={() => setSwitcherOpen((o) => !o)}
              ref={switcherButton}
              aria-label="Switch profile"
              aria-expanded={switcherOpen}
              className="topbar-control topbar-profile flex min-h-11 min-w-11 items-center justify-center gap-2 px-1.5 py-1 md:pr-3"
            >
              <ProfileAvatar avatar={activeStudent.avatar} initials={activeStudent.initials} background={activeStudent.avatarBg} className="size-8 text-xs" />
              <div className="hidden max-w-32 text-left md:block [&>p]:truncate">
                <p className="text-xs font-bold text-[#2B2D26] dark:text-text-primary leading-tight">
                  {activeStudent.name}
                </p>
                <p className="text-[11px] text-[#6B705C] dark:text-text-secondary leading-tight">
                  {useCase === 'study' ? activeStudent.grade : workspaceLabels.short}
                </p>
              </div>
              <ChevronDown className="hidden size-4 text-text-secondary md:block" />
            </button>

            {switcherOpen && (
              <div className="topbar-popover absolute right-0 z-30 mt-2 max-h-[75dvh] w-72 max-w-[calc(100vw-1.5rem)] overflow-y-auto p-2">
                <p className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6B705C] dark:text-text-secondary">
                  Switch Profile · {db.students.length}/{maxProfilesPerAccount}
                </p>
                <div className="space-y-1">
                  {db.students.map((student) => {
                    const selected = student.id === activeStudent.id;
                    const canDelete = db.students.length > 1;
                    return (
                      <div
                        key={student.id}
                        className={cn(
                          'flex w-full items-center justify-between gap-1 rounded-xl px-2 py-1.5 transition-colors',
                          selected
                            ? 'bg-[#E9EDC9]/75 dark:bg-bg-elevated'
                            : 'hover:bg-[#FEFAE0] dark:hover:bg-bg-elevated/70'
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            switchStudent(student.id);
                            setSwitcherOpen(false);
                          }}
                          className="flex flex-1 items-center justify-between gap-2 text-left min-w-0 px-1 py-0.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ProfileAvatar avatar={student.avatar} initials={student.initials} background={student.avatarBg} className="size-8 text-xs" />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#2B2D26] dark:text-text-primary truncate">
                                {student.name}
                              </p>
                              <p className="text-[11px] text-[#6B705C] dark:text-text-secondary truncate">
                                {getUseCase(student.useCase) === 'study' ? student.grade : workspaceModes[getUseCase(student.useCase)].short}
                              </p>
                            </div>
                          </div>
                          {selected && (
                            <Check className="h-4 w-4 text-[#3A422E] dark:text-accent-secondary shrink-0" />
                          )}
                        </button>

                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => {
                              setStudentToDelete(student);
                              setSwitcherOpen(false);
                            }}
                            title={`Remove ${student.name}`}
                            aria-label={`Remove ${student.name}`}
                            className="shrink-0 rounded-lg p-1.5 text-[#6B705C] hover:bg-[#F8E2DA] hover:text-[#9C4228] dark:text-text-secondary dark:hover:bg-danger-bg dark:hover:text-danger-text transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2 border-t border-[#EDE6D0] dark:border-border-subtle pt-2 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileEditor({ tab: 'profile' });
                      setSwitcherOpen(false);
                    }}
                    className="flex w-full items-center justify-center gap-1.5 min-h-11 rounded-xl bg-[#E9EDC9] px-3 py-2 text-xs font-bold text-[#3A422E] hover:bg-[#CCD5AE] dark:bg-bg-elevated dark:text-accent-secondary dark:hover:bg-border-subtle transition-colors"
                  >
                    <UserCog className="h-3.5 w-3.5" />
                    Edit Profile & Planner
                  </button>
                  <button
                    type="button"
                    disabled={db.students.length >= maxProfilesPerAccount}
                    onClick={() => { setSwitcherOpen(false); setAddStudentOpen(true); }}
                    className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-[#FAEDCD] disabled:opacity-50 px-3 py-2 text-xs font-bold text-[#2B2D26] hover:bg-[#F3DFB2] dark:bg-accent-primary dark:text-bg-main dark:hover:bg-accent-hover transition-colors"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Add Profile
                  </button>
                  {db.students.length >= maxProfilesPerAccount &&
                    <p className="px-2 py-1 text-xs text-text-secondary">{profileLimitMessage}</p>}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {quickAdd === 'menu' && <Modal open title="Quick add" onClose={() => setQuickAdd(undefined)}>
        <div className="grid gap-2">
          {isViewAvailable('todos') && <Button variant="outline" onClick={() => setQuickAdd('task')}>Add task</Button>}
          {isViewAvailable('planner') && <Button variant="outline" onClick={() => setQuickAdd('session')}>Add session</Button>}
          {isViewAvailable('focus') && <Button variant="outline" onClick={() => {
            setQuickAdd(undefined);
            onSearchNavigate({ view: 'focus' });
          }}>Open Focus Timer</Button>}
        </div>
      </Modal>}
      {quickAdd === 'task' && <Modal open title="Add task" onClose={() => setQuickAdd(undefined)}>
        <TodoAddForm date={today} onAdded={() => setQuickAdd(undefined)} />
      </Modal>}
      {quickAdd === 'session' && <AddSessionsModal date={today} subject={subjectOptions[0] ?? ''} onClose={() => setQuickAdd(undefined)} />}

      <Modal
        open={addStudentOpen}
        onClose={() => setAddStudentOpen(false)}
        title="Add Profile"
        maxWidthClass="max-w-2xl"
        subtitle="Each profile has its own schedule, check-ins, and progress."
      >
        <CreateProfileForm
          onCancel={() => setAddStudentOpen(false)}
          onCreate={(profile) => { addStudent(profile); setAddStudentOpen(false); }}
        />
      </Modal>

      <Modal
        open={Boolean(studentToDelete)}
        onClose={() => setStudentToDelete(null)}
        title="Remove Profile"
        subtitle="This permanently deletes the profile’s planner, check-ins, and progress."
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-2xl border border-[#C86D51]/40 bg-[#F8E2DA]/65 dark:border-danger-text/40 dark:bg-danger-bg p-4 text-xs text-[#9C4228] dark:text-danger-text">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Are you sure you want to remove{' '}
              <span className="font-bold text-[#2B2D26] dark:text-text-primary">
                {studentToDelete?.name}
              </span>{' '}
              {studentToDelete?.grade ? `(${studentToDelete.grade})` : ''}? This action cannot be undone.
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStudentToDelete(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={() => {
                if (studentToDelete) {
                  removeStudent(studentToDelete.id);
                }
                setStudentToDelete(null);
              }}
            >
              <Trash2 className="h-4 w-4" />
              Remove Profile
            </Button>
          </div>
        </div>
      </Modal>
      <StudentProfileModal
        open={Boolean(profileEditor)}
        initialTab={profileEditor?.tab} archiveId={profileEditor?.archiveId}
        onClose={() => setProfileEditor(undefined)}
      />
    </>
  );
}
