import { FocusPreferences } from './FocusPreferences';
import { useIsMobilePwa } from '@/services/pwaFocusLock';
import { WorkspaceExports } from './WorkspaceExports';
import { openSearchSection, useSearchRequest } from '@/components/layout/searchNavigation';
import { useAutoSave } from '@/hooks/useAutoSave';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, Cloud, History, Info, Moon, PanelsTopLeft, Search, SlidersHorizontal, Tags, UserRound } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { useTheme } from '@/store/ThemeContext';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { useAccount } from '@/store/AccountContext';
import { Button, Input, Select } from '@/components/ui/Primitives';
import { ProfileAvatar } from '@/components/profile/AvatarPicker';
import { StudentProfileModal } from '@/components/profile/StudentProfileModal';
import { DeleteAccountButton } from './DeleteAccountButton';
import { SubjectManager } from './SubjectManager';
import { WorkspacePreferences } from './WorkspacePreferences';
import { WorkspaceFeatures } from './WorkspaceFeatures';
import { MobileShortcutSettings } from './MobileShortcutSettings';
import { DurationFields } from '@/components/focus/DurationFields';
import { focusDuration, focusRingtoneDuration, maxFocusRingtoneSeconds } from '@/services/focusTime';
import { Class10Courses } from '@/components/syllabus/Class10Courses';
import { PresetSubjectChoices } from '@/components/syllabus/PresetSubjectChoices';
import { presetForProfile, syllabusPresetPacks } from '@/services/syllabusPresets';
import './settings.css';

type SettingsCategory = 'profile' | 'features' | 'categories' | 'preferences' | 'account';

function categoryForTarget(id: string): SettingsCategory {
  if (id.startsWith('account-')) return 'account';
  if (id === 'workspace-features') return 'features';
  if (id === 'workspace-categories' || id.startsWith('category-')) return 'categories';
  if (id === 'planner-preferences') return 'preferences';
  return 'profile';
}

export function SettingsView({ onBack, onOpenChanges }: { onBack: () => void; onOpenChanges: () => void }) {
  const { activeStudent, useCase, workspaceLabels, setActiveView } = useScheduler();
  const [selected, setSelected] = useState<SettingsCategory | null>(null);
  const [query, setQuery] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobile, setMobile] = useState(() => window.matchMedia('(width < 1024px)').matches);
  const showMenu = mobile && !selected;
  const current = selected ?? 'profile';
  const isMobilePwa = useIsMobilePwa();
  const destination = useRef<string>();
  const panel = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    if (mobile) title.current?.closest('.workspace-scroll')?.scrollTo(0, 0);
  }, [mobile, selected]);
  useEffect(() => {
    const viewport = window.matchMedia('(width < 1024px)');
    const update = () => setMobile(viewport.matches);
    viewport.addEventListener('change', update);
    update();
    return () => viewport.removeEventListener('change', update);
  }, []);

  const sections = [
    { id: 'profile', label: 'Profile & workspace', icon: UserRound, description: 'Manage your profile, avatar, and workspace type.',
      terms: 'name edit class exam grade avatar planner archives' },
    { id: 'features', label: 'Workspace features', icon: PanelsTopLeft, description: 'Choose which tools appear in this workspace.',
      terms: `enable disable hide show modules ${workspaceLabels.planner} ${workspaceLabels.todos} ${workspaceLabels.attendance} ${workspaceLabels.timer} ${workspaceLabels.tracker} timetable studio stopwatch ${useCase === 'study' ? 'syllabus tracker' : ''}` },
    { id: 'categories', label: workspaceLabels.categories, icon: Tags, description: `Manage the ${workspaceLabels.categories.toLowerCase()} you use across your workspace.`,
      terms: 'categories subjects projects rename color' },
    { id: 'preferences', label: 'Preferences', icon: SlidersHorizontal, description: 'Set your appearance, focus defaults, and daily habits.',
      terms: `appearance theme dark light timer duration ringtone mute sound pomodoro cycle breaks browser notifications task rollover target test score ${mobile ? 'mobile bottom bar navigation shortcuts' : ''} ${isMobilePwa ? 'focus lock strict accountability pwa grace pause' : ''} ${useCase === 'study' ? 'cbse class 10 hindi english course cuet competitive exam preset stream subjects' : ''}` },
    { id: 'account', label: 'Account & sync', icon: Cloud, description: 'Review sign-in details and how your data is saved.',
      terms: 'email cloud sync local import reset delete account sign out backup export JSON calendar ics' },
  ] as const;
  const section = sections.find(({ id }) => id === current) ?? sections[0];
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = (value: string) => words.every((word) => value.toLowerCase().includes(word));
  const visibleSections = sections.filter(({ label, terms }) => matches(`${label} ${terms}`));
  const showChanges = matches('App Changes Log updates history');
  const search = (
    <label className="settings-search">
      <Search size={mobile ? 20 : 17} aria-hidden="true" />
      <input type="search" aria-label="Search settings" placeholder="Search settings" value={query}
        onChange={(event) => setQuery(event.target.value)} />
    </label>
  );
  const empty = <p role="status" className="settings-detail p-2">No matching settings. <button type="button" className="min-h-11 underline" onClick={() => setQuery('')}>Clear search</button></p>;

  useSearchRequest('settings', (request) => {
    if (request.kind !== 'section') return;
    const category = categoryForTarget(request.id);
    setQuery('');
    if (!showMenu && category === current) openSearchSection(request.id);
    else {
      destination.current = request.id;
      setSelected(category);
    }
  });

  useEffect(() => {
    if (destination.current) {
      openSearchSection(destination.current);
      destination.current = undefined;
    }
  }, [selected]);

  return (
    <div className="settings-layout">
      {mobile ? <>
        <header className="settings-mobile-header">
          <button type="button" aria-label={showMenu ? 'Back to workspace' : 'Back to Settings'}
            onClick={showMenu ? onBack : () => setSelected(null)}><ArrowLeft size={22} /></button>
          <h1 ref={title} tabIndex={-1} id="settings-category-heading">{showMenu ? 'Settings' : section.label}</h1>
          <button type="button" aria-label="Open User Guide" onClick={() => setActiveView('guide')}><Info size={21} /></button>
        </header>
        {showMenu && <>
          <nav className="settings-mobile-menu" aria-label="Settings categories">
            {([['account', 'profile'], ['preferences'], ['features', 'categories']] as SettingsCategory[][]).map(group => {
              const rows = group.flatMap(key => visibleSections.filter(item => item.id === key));
              return rows.length > 0 && <div key={group[0]}>
                {rows.map(({ id, label, icon: Icon }) => (
                  <button type="button" key={id} onClick={() => setSelected(id)}>
                    <Icon size={21} aria-hidden="true" />
                    <span>{label}{id === 'preferences' && <small>Appearance, timer and mobile shortcuts</small>}</span>
                    {id === 'profile' && <span className="truncate">{activeStudent.name}</span>}
                    <ChevronRight size={17} aria-hidden="true" />
                  </button>
                ))}
              </div>;
            })}
            {showChanges && <div><button type="button" onClick={onOpenChanges}>
              <History size={21} aria-hidden="true" /><span>App Changes Log</span><ChevronRight size={17} aria-hidden="true" />
            </button></div>}
            {!showChanges && !visibleSections.length && empty}
          </nav>
          <div className="settings-mobile-search">{search}</div>
        </>}
      </> : <aside className="settings-rail">
        <button type="button" className="settings-back" onClick={onBack}><ArrowLeft size={17} aria-hidden="true" /> Back to workspace</button>
        <h1 ref={title} tabIndex={-1}>Settings</h1>
        {search}
        <nav aria-label="Settings categories">
          {visibleSections.map(({ id, label, icon: Icon }) => (
            <button type="button" key={id} aria-current={current === id ? 'true' : undefined}
              onClick={() => {
                setQuery('');
                setSelected(id);
                panel.current?.scrollTo(0, 0);
              }}>
              <Icon size={18} aria-hidden="true" /><span>{label}</span><ChevronRight size={14} aria-hidden="true" />
            </button>
          ))}
          {visibleSections.length === 0 && empty}
        </nav>
      </aside>}
      {!showMenu && <section ref={panel} className="settings-panel" aria-labelledby="settings-category-heading">
        <div className="settings-content">
          <header className="settings-heading">
            {!mobile && <h2 id="settings-category-heading">{section.label}</h2>}
            <p className="settings-detail">{section.description}</p>
          </header>
          {current === 'profile' && <>
            <div className="settings-row mb-4">
              <div className="flex min-w-0 items-center gap-3">
                <ProfileAvatar avatar={activeStudent.avatar} initials={activeStudent.initials}
                  background={activeStudent.avatarBg} className="size-11 shrink-0" />
                <span className="min-w-0 break-words"><strong>{activeStudent.name}</strong>
                  <span className="settings-detail">{workspaceLabels.label}</span>
                </span>
              </div>
              <Button variant="outline" onClick={() => setProfileOpen(true)}>Edit profile &amp; planners</Button>
            </div>
            <WorkspacePreferences />
          </>}
          {current === 'features' && <WorkspaceFeatures />}
          {current === 'categories' && <SubjectManager key={useCase} />}
          {current === 'preferences' && <Preferences mobile={mobile} />}
          {current === 'account' && <AccountSettings />}
        </div>
      </section>}
      {profileOpen && <StudentProfileModal open onClose={() => setProfileOpen(false)} />}
    </div>
  );
}

function Preferences({ mobile }: { mobile: boolean }) {
  const { activeStudent, db, updateStudentProfile, useCase, updateSettings, setThemePreference } = useScheduler();
  const { isDark, setTheme } = useTheme();
  const showCourses = useCase === 'study' && (presetForProfile(activeStudent.grade)?.id === 'Class 10'
    || activeStudent.class10HindiCourse || activeStudent.class10EnglishCourse);
  const savedDuration = focusDuration(db.settings);
  const savedRingtoneDuration = focusRingtoneDuration(db.settings);
  const [duration, setDuration] = useState(savedDuration);
  const [ringtoneDuration, setRingtoneDuration] = useState(String(savedRingtoneDuration));
  const [target, setTarget] = useState(String(activeStudent.targetScore ?? 85));
  const { queue, flush } = useAutoSave();

  useEffect(() => { setDuration(savedDuration); }, [savedDuration]);
  useEffect(() => { setRingtoneDuration(String(savedRingtoneDuration)); }, [savedRingtoneDuration]);
  useEffect(() => { setTarget(String(activeStudent.targetScore ?? 85)); }, [activeStudent.targetScore]);

  return <div id="planner-preferences" tabIndex={-1}>
    <label className="settings-row settings-feature">
      <Moon size={19} aria-hidden="true" />
      <span><strong>Dark mode</strong><span className="settings-detail">Save the dark palette for this browser across Scheduler.ai.</span></span>
      <input type="checkbox" role="switch" aria-label="Dark mode" checked={isDark} onChange={(event) => {
        const next = event.target.checked ? 'dark' : 'light';
        setTheme(next);
        setThemePreference(next);
      }} />
    </label>
    {mobile && <MobileShortcutSettings />}
    {showCourses && <div className="settings-row"><Class10Courses /></div>}
    {useCase === 'study' && <ExamPresetPreferences key={activeStudent.id} />}
    <div className="settings-row">
      <div className="grid w-full gap-4 sm:grid-cols-2">
        <DurationFields value={duration} label="Default focus duration" onChange={(next) => {
          setDuration(next);
          queue('duration', next > 0 ? () => updateSettings({ pomodoroSeconds: next, pomodoroMinutes: next / 60 }) : undefined);
        }} />
        <label className="block text-sm font-semibold">Focus completion ringtone (seconds)
          <Input className="mt-1" type="number" min={1} max={maxFocusRingtoneSeconds} step={1}
            value={ringtoneDuration} onBlur={() => flush('ringtone')} onChange={(event) => {
              const { value, valueAsNumber, validity } = event.currentTarget;
              setRingtoneDuration(value);
              queue('ringtone', value && validity.valid ? () => updateSettings({ focusRingtoneSeconds: valueAsNumber }) : undefined);
            }} />
          {!/^[0-9]+$/.test(ringtoneDuration) || +ringtoneDuration < 1 || +ringtoneDuration > maxFocusRingtoneSeconds
            ? <span role="status" className="block text-xs text-danger-text">Enter 1–{maxFocusRingtoneSeconds} whole seconds to save.</span> : null}
        </label>
        {useCase === 'study' && <label className="block text-sm font-semibold">Target test score (%)
          <Input className="mt-1" type="number" min={0} max={100} value={target}
            onBlur={() => flush('score')} onChange={(event) => {
              const { value, valueAsNumber, validity } = event.currentTarget;
              setTarget(value);
              queue('score', value && validity.valid ? () => updateStudentProfile(activeStudent.id, { targetScore: valueAsNumber }) : undefined);
            }} />
        </label>}
      </div>
    </div>
    <FocusPreferences />
    <label className="settings-row settings-feature">
      <span><strong>Roll unfinished tasks over to today</strong><span className="settings-detail">Keep the original due date when a task moves.</span></span>
      <input type="checkbox" role="switch" aria-label="Roll unfinished tasks over to today" checked={db.settings.todoRollover !== false}
        onChange={(event) => updateSettings({ todoRollover: event.target.checked })} />
    </label>
  </div>;
}

function ExamPresetPreferences() {
  const { activeStudent } = useScheduler();
  const exams = syllabusPresetPacks.filter(({ group }) => group === 'Entrance and competitive exams');
  const profileExam = presetForProfile(activeStudent.grade, activeStudent.targetExam);
  const initialExam = profileExam?.group === 'Entrance and competitive exams' ? profileExam.id
    : exams.find(({ id }) => activeStudent.presetSubjectSelections?.[id])?.id;
  const [id, setId] = useState(initialExam ?? '');
  const pack = exams.find((exam) => exam.id === id);

  return <div className="settings-row">
    <div className="w-full space-y-3">
      <label className="block text-sm font-semibold">Competitive exam preset
        <Select className="mt-1" value={id} onChange={(event) => setId(event.target.value)}>
          <option value="">Choose an exam</option>
          {exams.map((exam) => <option key={exam.id} value={exam.id}>{exam.label}</option>)}
        </Select>
      </label>
      {pack && <PresetSubjectChoices key={id} pack={pack} />}
    </div>
  </div>;
}

function AccountSettings() {
  const { isolated, cloudStatus, retryCloudSync, importLocalData, resetAllData } = useScheduler();
  const account = useAccount();

  return <div id="account-sync" tabIndex={-1} className="space-y-4">
    <WorkspaceExports />
    {account ? <>
      <div className="settings-row"><strong>Sign-in email</strong>
        <span className="settings-detail [overflow-wrap:anywhere]">{account.session.user.email || 'No email on file'}</span>
      </div>
      <div className="settings-row"><div><strong>Cloud sync</strong><p role="status" className="settings-detail">{cloudStatus}</p></div>
        <Button id="account-sync-now" variant="outline" onClick={retryCloudSync}>Sync now</Button>
      </div>
      <div className="flex flex-wrap gap-2">
        {importLocalData && <Button id="account-import" variant="outline" onClick={importLocalData}>Import local planner</Button>}
        <SignOutButton id="account-sign-out" />
      </div>
      <DeleteAccountButton />
    </> : isolated ? <>
      <p className="settings-detail">This testing workspace is stored in this browser.</p>
      <SignOutButton id="account-sign-out" />
    </> : <>
      <p className="settings-detail">This workspace is saved in this browser. Cloud sign-in is available when Supabase is configured for this deployment.</p>
      <Button id="account-reset" variant="danger" size="sm" onClick={() => {
        if (window.confirm('Delete this browser’s workspace and start over?')) resetAllData?.();
      }}>Reset local workspace</Button>
    </>}
  </div>;
}
