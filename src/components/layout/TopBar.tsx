import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  ChevronDown,
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
  Trash2,
  UserCog,
  UserPlus,
  X,
} from 'lucide-react';
import { StudentProfile } from '@/types/scheduler';
import { useScheduler } from '@/store/SchedulerContext';
import { useTheme } from '@/store/ThemeContext';
import { ProfileAvatar } from '@/components/profile/AvatarPicker';
import { getUseCase, workspaceModes } from '@/services/workspaceModes';
import { StudentProfileModal } from '@/components/profile/StudentProfileModal';
import { Button, Input, Modal } from '@/components/ui/Primitives';
import { formatShortDate } from '@/utils/dateUtils';
import { cn } from '@/utils/cn';
import { userGuideLabel } from './workspacePages';

interface TopBarProps {
  mobileSidebarOpen: boolean;
  onOpenMobileSidebar: () => void;
  onOpenPdfImport: () => void;
}

export function TopBar({ mobileSidebarOpen, onOpenMobileSidebar, onOpenPdfImport }: TopBarProps) {
  const { isDark, toggleTheme } = useTheme();
  const {
    db,
    activeStudent,
    studentStudyDays,
    studentTests,
    globalSearch,
    setGlobalSearch,
    switchStudent,
    addStudent,
    removeStudent,
    activeView,
    setActiveView,
    setThemePreference,
    plannerModes, workspaceLabels, useCase, pdfEnabled,
  } = useScheduler();

  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [addStudentOpen, setAddStudentOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState<StudentProfile | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);

  const [newName, setNewName] = useState('');
  const [newGrade, setNewGrade] = useState('');
  const [newEmail, setNewEmail] = useState('');

  const switcherRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return { days: [], tests: [] };
    return {
      days: !plannerModes.includes('planner') ? [] : studentStudyDays
        .filter(
          (d) =>
            d.topic.toLowerCase().includes(q) ||
            d.subject.toLowerCase().includes(q) ||
            d.date.includes(q)
        )
        .slice(0, 4),
      tests: useCase === 'personal' && !pdfEnabled ? [] : studentTests
        .filter((t) => (t.kind === 'review') === (useCase === 'work' || useCase === 'custom') &&
          (t.title.toLowerCase().includes(q) || t.subject.toLowerCase().includes(q) || t.date.includes(q))
        )
        .slice(0, 4),
    };
  }, [globalSearch, plannerModes, studentStudyDays, studentTests, useCase, pdfEnabled]);

  const handleCreateStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    addStudent(newName, newGrade, newEmail);
    setNewName('');
    setNewGrade('');
    setNewEmail('');
    setAddStudentOpen(false);
    setSwitcherOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-20 flex items-center justify-between gap-1 border-b sm:gap-2 border-[#EDE6D0] bg-[#FEFAE0]/90 dark:border-border-subtle dark:bg-bg-main/90 backdrop-blur-md px-2 py-2 sm:px-7 sm:py-3.5">
        <div className="flex min-w-0 flex-1 items-center gap-1 sm:gap-3 max-w-xl">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="grid size-11 shrink-0 place-items-center lg:hidden rounded-xl border border-[#E5DEC9] bg-white p-2 text-[#2B2D26] hover:bg-[#FAEDCD] dark:border-border-subtle dark:bg-bg-card dark:text-text-primary dark:hover:bg-bg-elevated"
            aria-label="Open navigation"
            aria-expanded={mobileSidebarOpen}
            aria-controls={mobileSidebarOpen ? 'mobile-navigation' : undefined}
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* Global Search Input */}
          <div ref={searchRef} className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-4 sm:left-3.5 w-4 -translate-y-1/2 text-[#6B705C] dark:text-text-secondary" />
            <input
              type="text"
              value={globalSearch}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search…"
              aria-label="Search workspace"
              className={`w-full rounded-full border border-[#E5DEC9] bg-white min-h-11 py-2.5 pl-7 sm:pl-9 ${globalSearch ? 'pr-8' : 'pr-2'} text-base sm:text-sm text-[#2B2D26] placeholder:text-[#6B705C]/75 shadow-xs focus:border-[#D4A373] focus:outline-none focus:ring-2 focus:ring-[#CCD5AE]/50 dark:border-border-subtle dark:bg-bg-card dark:text-text-primary dark:placeholder:text-text-muted dark:focus:border-accent-primary dark:focus:ring-accent-primary/25`}
            />
            {globalSearch && (
              <button
                type="button"
                onClick={() => setGlobalSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#6B705C] hover:bg-[#E9EDC9] dark:text-text-secondary dark:hover:bg-bg-elevated"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}

            {/* Quick Lookup Dropdown */}
            {searchFocused &&
              globalSearch.trim().length > 0 &&
              (searchResults.days.length > 0 || searchResults.tests.length > 0) && (
                <div className="absolute left-0 right-0 top-full mt-2 rounded-2xl border border-[#E5DEC9] bg-white dark:border-border-subtle dark:bg-bg-card p-2 shadow-xl z-30">
                  {searchResults.days.length > 0 && (
                    <div className="mb-1">
                      <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#6B705C] dark:text-text-secondary">
                        {workspaceLabels.topics}
                      </p>
                      {searchResults.days.map((day) => (
                        <button
                          key={day.id}
                          type="button"
                          onClick={() => {
                            setActiveView('planner');
                            setSearchFocused(false);
                          }}
                          className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs hover:bg-[#FEFAE0] dark:hover:bg-bg-elevated"
                        >
                          <div className="min-w-0 pr-2">
                            <p className="font-semibold text-[#2B2D26] dark:text-text-primary truncate">
                              {day.topic}
                            </p>
                            <p className="text-[11px] text-[#6B705C] dark:text-text-secondary">
                              {day.subject} • {formatShortDate(day.date)}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-[#E9EDC9] px-2 py-0.5 text-[10px] font-semibold text-[#3A422E] dark:bg-success-bg dark:text-accent-secondary">
                            Planner
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.tests.length > 0 && (
                    <div>
                      <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#6B705C] dark:text-text-secondary">
                        {workspaceLabels.reviews}
                      </p>
                      {searchResults.tests.map((test) => (
                        <button
                          key={test.id}
                          type="button"
                          onClick={() => {
                            setActiveView('tests');
                            setSearchFocused(false);
                          }}
                          className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs hover:bg-[#FEFAE0] dark:hover:bg-bg-elevated"
                        >
                          <div className="min-w-0 pr-2">
                            <p className="font-semibold text-[#2B2D26] dark:text-text-primary truncate">
                              {test.title}
                            </p>
                            <p className="text-[11px] text-[#6B705C] dark:text-text-secondary">
                              {test.subject} • {formatShortDate(test.date)}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-[#FAEDCD] px-2 py-0.5 text-[10px] font-semibold text-[#7D552D] dark:bg-holiday-bg dark:text-holiday-text">
                            {test.status === 'graded'
                              ? test.marksObtained === null ? 'Complete' : `${test.marksObtained}/${test.maxMarks}`
                              : test.status === 'not_conducted'
                              ? 'Not Conducted'
                              : test.status === 'missed'
                              ? 'Missed / Absent'
                              : test.status === 'holiday'
                              ? 'Holiday'
                              : 'Pending'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
          </div>
        </div>

        {/* Theme and student controls */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-3">
          <button
            type="button"
            onClick={() => setActiveView('guide')}
            aria-label={userGuideLabel}
            aria-current={activeView === 'guide' ? 'page' : undefined}
            title={userGuideLabel}
            className={cn(
              'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-border-subtle bg-bg-card text-sm font-semibold text-text-primary transition-colors hover:bg-bg-elevated xl:px-3.5',
              activeView === 'guide' && 'border-accent-primary bg-bg-elevated'
            )}
          >
            <BookOpen size={17} aria-hidden="true" />
            <span className="hidden xl:inline">{userGuideLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              toggleTheme();
              setThemePreference(isDark ? 'light' : 'dark');
            }}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="flex size-11 items-center justify-center rounded-full border border-[#E5DEC9] bg-white text-[#2B2D26] hover:bg-[#FAEDCD]/70 dark:border-border-subtle dark:bg-bg-card dark:text-accent-primary dark:hover:bg-bg-elevated transition-colors"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Multi-Student Switcher */}
          <div ref={switcherRef} className="relative">
            <button
              type="button"
              onClick={() => setSwitcherOpen((o) => !o)}
              aria-label="Switch profile"
              aria-expanded={switcherOpen}
              className="flex min-h-11 min-w-11 items-center gap-2.5 rounded-full border border-[#E5DEC9] bg-white py-1.5 pl-1.5 pr-1.5 sm:pr-3 hover:bg-[#FAEDCD]/60 dark:border-border-subtle dark:bg-bg-card dark:hover:bg-bg-elevated transition-colors"
            >
              <ProfileAvatar avatar={activeStudent.avatar} initials={activeStudent.initials} background={activeStudent.avatarBg} className="size-8 text-xs" />
              <div className="hidden max-w-36 text-left sm:block [&>p]:truncate">
                <p className="text-xs font-bold text-[#2B2D26] dark:text-text-primary leading-tight">
                  {activeStudent.name}
                </p>
                <p className="text-[11px] text-[#6B705C] dark:text-text-secondary leading-tight">
                  {useCase === 'study' ? activeStudent.grade : workspaceLabels.short}
                </p>
              </div>
              <ChevronDown className="hidden h-4 w-4 sm:block text-[#6B705C] dark:text-text-secondary" />
            </button>

            {switcherOpen && (
              <div className="absolute right-0 mt-2 max-h-[75dvh] w-72 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-[20px] border border-[#E5DEC9] bg-white dark:border-border-subtle dark:bg-bg-card p-2 shadow-xl z-30">
                <p className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6B705C] dark:text-text-secondary">
                  Switch Profile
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
                      setProfileModalOpen(true);
                      setSwitcherOpen(false);
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#E9EDC9] px-3 py-2 text-xs font-bold text-[#3A422E] hover:bg-[#CCD5AE] dark:bg-bg-elevated dark:text-accent-secondary dark:hover:bg-border-subtle transition-colors"
                  >
                    <UserCog className="h-3.5 w-3.5" />
                    Manage Profile & Planner
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddStudentOpen(true)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#FAEDCD] px-3 py-2 text-xs font-bold text-[#2B2D26] hover:bg-[#F3DFB2] dark:bg-accent-primary dark:text-bg-main dark:hover:bg-accent-hover transition-colors"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Add Profile
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <Modal
        open={addStudentOpen}
        onClose={() => setAddStudentOpen(false)}
        title="Add Profile"
        subtitle="Each profile has its own schedule, check-ins, and progress."
      >
        <form onSubmit={handleCreateStudent} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#2B2D26] dark:text-text-primary mb-1.5">
              Display name
            </label>
            <Input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Rohan Mehta"
            />
          </div>
          {useCase === 'study' && <div>
            <label className="block text-xs font-semibold text-[#2B2D26] dark:text-text-primary mb-1.5">
              Class / Target Exam
            </label>
            <Input
              value={newGrade}
              onChange={(e) => setNewGrade(e.target.value)}
              placeholder="e.g., Class 11 • JEE Foundation"
            />
          </div>}
          <div>
            <label className="block text-xs font-semibold text-[#2B2D26] dark:text-text-primary mb-1.5">
              Email (Optional)
            </label>
            <Input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="student@example.com"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAddStudentOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">
              <Plus className="h-4 w-4" />
              Create Profile
            </Button>
          </div>
        </form>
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
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        onOpenPdfImport={onOpenPdfImport}
      />
    </>
  );
}
