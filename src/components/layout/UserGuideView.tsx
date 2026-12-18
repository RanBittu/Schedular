import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight, BookOpen, BookOpenCheck, CalendarDays, ChartNoAxesCombined, ChevronDown, ClipboardCheck, History, LayoutDashboard, ListTodo,
  CheckCircle2, Pencil, Search, Settings, Shield, Table2, Timer, UserRound, type LucideIcon,
} from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { useTheme, type ThemeMode } from '@/store/ThemeContext';
import { Button, Input } from '@/components/ui/Primitives';
import { timetableModeFor, timetableModes } from '@/services/timetableModes';
import { isReviewUseCase } from '@/services/workspaceModes';
import type { ActiveView } from '@/types/scheduler';
import { userGuideLabel } from './workspacePages';
import './userGuide.css';

type GuideSection = {
  id: string;
  title: string;
  icon: LucideIcon;
  steps: string[];
  screen: string;
  controls: { label: string; caption: string; kind?: 'action' | 'select' | 'field' | 'checked' }[];
  chart?: boolean;
  view?: ActiveView;
};

type GuideWorkspace = Pick<ReturnType<typeof useScheduler>,
  'useCase' | 'workspaceLabels' | 'hasAcademicTracking' | 'subjectOptions' | 'isViewAvailable'>;

const guideSections = ({ useCase, workspaceLabels: labels, hasAcademicTracking, subjectOptions, isViewAvailable }: GuideWorkspace): GuideSection[] => ([
  {
    id: 'account-profile', view: 'settings', title: 'Getting started with your profile', icon: UserRound, screen: 'Create Profile',
    steps: [
      'Select Get Started or Log In on the homepage. Verify your email if prompted, or continue with Google.',
      'Choose Study, Work, Personal or Hybrid. Add a display name and avatar.',
      ...(useCase === 'study' ? ['Choose a class or exam for your first Study profile. For Olympiad / NTSE, also choose the specific exam.'] : []),
      'Use the top-bar profile menu to switch or add profiles. Each account supports up to five.',
      'On mobile, use the bottom bar and More to find other pages. Open the three-dot Quick Actions menu for page actions.',
    ],
    controls: [
      { label: labels.label, caption: 'Workspace type', kind: 'select' },
      ...(useCase === 'study' ? [{ label: 'Class / Exam Prep', caption: 'School Classes (NCERT) and exam options', kind: 'select' as const }] : []),
      { label: 'Display name', caption: 'Name shown in your workspace', kind: 'field' },
    ],
  },
  {
    id: 'universal-search', title: 'Find anything in your workspace', icon: Search, screen: 'Universal Search',
    steps: [
      'Open Search in the top bar, or press ⌘K on Mac or Ctrl+K on Windows and Linux.',
      'Enter a page, action, profile name or saved entry.',
      'Select Add task or Add session to create an entry in place. Open Focus Timer takes you straight to Timer. Quick actions depend on the tools enabled in your profile.',
      'On mobile, tap the plus in the top bar for the same quick actions. Use Show more results in Search to keep browsing.',
    ],
    controls: [{ label: 'Search…', caption: 'Find pages, menus and saved entries', kind: 'field' }],
  },
  {
    id: 'dashboard', view: 'dashboard', title: 'Dashboard overview', icon: LayoutDashboard, screen: 'Dashboard',
    steps: [
      'Use the action beside a card heading to open its page or log an entry.',
      'Add or check off today’s tasks in the To-do card.',
      'Open Weekly Planner from the weekly schedule card. On mobile, tap a date in the seven-day strip.',
      'Open a session card, or select Add session on an empty date.',
    ],
    controls: [
      { label: 'Open Weekly Planner', caption: 'To the right of the weekly schedule heading', kind: 'action' },
      { label: 'Review chapter notes', caption: 'Toggle a task in the Dashboard card', kind: 'checked' },
      { label: 'View all', caption: 'Open To-do List', kind: 'action' },
    ],
  },
  {
    id: 'daily-attendance', view: 'planner', title: 'Daily Planner, weekly schedule & attendance', icon: CalendarDays, screen: labels.planner,
    steps: [
      `In ${labels.planner}, pick a date and select Add Session. Choose a ${labels.category.toLowerCase()} and enter a topic.`,
      'Use Add session next to a date to schedule another session that day. Use the pencil to edit a session and the status control to mark progress.',
      'Use the calendar-arrow button on a session to move it forward one day. When several unfinished sessions are visible, use Move sessions +1 day in the Schedule header to shift them together.',
      'After a delete, status change or reschedule, choose Undo in the notification at the bottom of the screen within about six seconds. On desktop, you can also use Ctrl+Z or ⌘Z when you are outside a form field.',
      'With Timetable Studio enabled, matching slots appear automatically from today onward. Edits here apply to that date only.',
      'In Weekly Planner, choose a date or open a session card to see its details.',
      ...(isViewAvailable('attendance') ? [
        `Open ${labels.attendance} and choose ${useCase === 'study' ? 'Mark Today Present' : 'Check in Today'}. Use Log attendance for another date.`,
        'Choose Weekly or Monthly in statistics, then select the period and year. Sort history with Date & Day, or the sort button on mobile.',
      ] : []),
    ],
    controls: [
      { label: '30 Nov · Today', caption: 'Navigate or choose a day', kind: 'select' },
      { label: 'Add Session', caption: 'Create a session for the selected date', kind: 'action' },
      { label: 'Edit session', caption: 'Open the pencil on a session row' },
      { label: [labels.present, labels.absent, 'Holiday'].join(' · '), caption: 'Set a status in ' + labels.attendance, kind: 'field' },
    ],
  },
  {
    id: 'tasks', view: 'todos', title: 'To-do List, recurring tasks & rollover', icon: ListTodo, screen: 'To-do List',
    steps: [
      `Pick a date, enter a title, select a ${labels.category.toLowerCase()} and priority, then select Add task.`,
      'Choose Repeat for daily, weekday, weekly or custom weekday tasks. Open today or a future date to see its occurrence. Completing an occurrence keeps it in that date’s history.',
      'Use the checkbox to complete a task. On narrow screens, +1 day, Edit and Delete appear below the task details. Moving a recurring task keeps its next repeat on the regular date.',
      'Use the Move tasks +1 day button next to Status to shift the unfinished tasks in the current list. Choose Undo within about six seconds to reverse the last quick change.',
      'Deleting a recurring task skips that occurrence. To stop future repeats, edit an occurrence and set Repeat to Does not repeat.',
      'Control unfinished one-time task rollover under Settings → Preferences.',
    ],
    controls: [
      { label: 'All tasks', caption: 'Filter by completion', kind: 'select' },
      { label: 'Revise algebra', caption: 'Check or reopen a task', kind: 'checked' },
      { label: 'Edit task', caption: 'Change its details with the pencil' },
    ],
  },
  {
    id: 'deadlines', view: 'tests', title: labels.tracker, icon: ClipboardCheck, screen: labels.tracker,
    steps: [
      `In ${labels.tracker}, enter a title, ${labels.category.toLowerCase()} and due date, then select Add.`,
      'Use Edit to change priority, notes or status.',
      'Use the checkmark to complete an entry or reopen it. Choose Undo after a status change, reschedule or deletion.',
    ],
    controls: [
      { label: labels.category + ' · Due date', caption: 'Set the category and date', kind: 'select' },
      { label: 'Add', caption: 'Create the deadline or review', kind: 'action' },
      { label: 'Edit', caption: 'Change priority, notes or status' },
    ],
  },
  {
    id: 'tests', view: 'tests', title: 'Test Tracker & performance charts', icon: ChartNoAxesCombined, screen: 'Test Tracker',
    steps: [
      useCase === 'study' ? 'Open Test Tracker and add or select a test.' : 'Open Academic scorecard from the review page and add or select a test.',
      'Select Edit, set Status to Graded, and enter the marks obtained and maximum marks. Use Undo to reverse a grade, status change, reschedule or deletion.',
      ...(useCase === 'study' ? ['Link a revision plan or syllabus chapters when adding or editing the test.'] : []),
      'Filter results in Test Tracker, export scores, or view the Dashboard performance chart.',
    ],
    controls: [
      { label: 'All subjects', caption: 'Narrow scores or chart results', kind: 'select' },
      { label: 'Edit', caption: 'Set Graded and enter marks' },
    ],
    chart: true,
  },
  {
    id: 'syllabus', view: 'syllabus', title: 'Track your syllabus', icon: BookOpenCheck, screen: 'Syllabus Tracker',
    steps: [
      'Open Syllabus Tracker. On mobile, tap Syllabus or find it under More.',
      'On mobile, the plus, sliders and download icons to the right of the page title open Add chapter, Manage syllabus and Export checklist.',
      'Use Add chapter for one chapter. Open Manage syllabus for Bulk paste, presets or reset options.',
      'Choose a subject in the left column on desktop or use the Subject dropdown on phones and tablets. Select Clear filter to return to the full checklist.',
      'Each Study profile can use one syllabus preset. Open Manage syllabus → Edit or change preset to update subjects or courses, choose another preset, or paste one. Select Replace with current to apply your selection.',
      'Replacing a preset removes preset chapters outside the new selection and hides previous preset subjects with no remaining chapters. Chapters you added by hand and progress on matching chapters are kept.',
      'Check off chapters or expand Sub-topics to track them individually.',
      'Use Schedule to send material to an enabled planner or to-do list. Use Study now to open Focus Timer.',
      'Select Export checklist to download PDF, Excel or CSV.',
    ],
    controls: [
      { label: 'Clear filter', caption: 'Show chapters across all subjects', kind: 'action' },
      { label: 'Manage syllabus', caption: 'Import chapters, delete selected material, or reset the syllabus', kind: 'action' },
      { label: 'Schedule', caption: 'Create a linked session or to-do', kind: 'action' },
      { label: 'Study now', caption: 'Prefill chapter in Focus Timer', kind: 'action' },
    ],
  },
  {
    id: 'revision', view: 'syllabus', title: 'Plan exam revision', icon: BookOpenCheck, screen: 'Revision Tracker',
    steps: [
      'Use the buttons at the top of the page to switch between Syllabus Tracker and Revision Tracker.',
      'Select New Revision Plan. On mobile, tap the + icon beside the Revision Tracker title to create your first plan. Once a plan exists, find the + icon beside the plan selector.',
      'In the plan editor, set the dates and scope, choose syllabus material and subjects, then use Save Revision Plan at the bottom.',
      'Use the Subject and Revision status dropdowns to filter the checklist. Choose Any subject to clear the subject filter.',
      'Find plan action icons to the right of the filters or below them on smaller screens. Hover or use keyboard focus to see an icon’s name. Use Import Syllabus to bring material into an existing plan.',
      'Mark R1 for concepts, R2 for practice and R3 for quick review.',
      'Use Auto-Distribute to send remaining chapters to an enabled planner or to-do list.',
      'Use Export to download the revision plan.',
    ],
    controls: [
      { label: 'New Revision Plan', caption: 'Choose your exam dates and syllabus', kind: 'action' },
      { label: 'Auto-Distribute', caption: 'Schedule the remaining chapters', kind: 'action' },
    ],
  },
  {
    id: 'timetable', view: 'timetable', title: 'Build a weekly timetable', icon: Table2, screen: 'Timetable Studio',
    steps: [
      'Set your dates and weekdays in Week setup, or choose a timetable preset.',
      'Open Generate time slots and enter start time, end time and slot length. Leave Gap empty for zero.',
      useCase === 'study'
        ? 'Select a slot and choose a subject. Pick a syllabus chapter and topic, or enter a custom topic.'
        : useCase === 'work'
          ? 'Select a slot and enter a project and a meeting or task.'
          : 'Select a slot and enter its category and activity details.',
      'On mobile, use the Day picker to see that day’s periods. The Copy period and Duplicate / Move / Swap controls are on each filled card. On the desktop grid, hover over a period or tab to it to reveal those controls.',
      'Choose Copy period to turn on Stamp mode, then select any cell to paste. A filled cell is replaced. Switch Stamp mode off to edit cells while keeping the copied period available through the Paste button. Choose Done or press Escape to clear the copy.',
      'On desktop, Tab to a cell and press Ctrl+C or ⌘C to copy it. Tab to the destination and press Ctrl+V or ⌘V to paste. Enter activates the focused control.',
      'In the slot editor, use Also apply to to save the same period at that time on other active days. Select individual days, Weekdays, or All days, then save once.',
      'On the desktop grid, drag a period to another day or time. Dropping on a filled cell swaps the two periods. Hold Alt or Option while dropping to copy. On mobile or with a keyboard, open Duplicate / Move / Swap and pick the target day and time.',
      'After replacing, moving, swapping, or removing a period, choose Undo in the banner at the bottom of the screen. You can also press Ctrl+Z or ⌘Z while focused on a cell. Undo is available for about six seconds.',
      'Use Save as preset to reuse the timetable, or Manage presets to edit or remove a saved preset.',
      'Use Duplicate day to copy slots, or export the timetable as PDF, Excel or CSV. Choose Undo after applying a preset, changing active days, removing a time row or clearing the timetable.',
    ],
    controls: [
      { label: timetableModes[timetableModeFor(useCase)].presets[0].label, caption: 'Choose a timetable preset', kind: 'select' },
      { label: 'Add time row', caption: 'Set a start and end time', kind: 'action' },
      ...(useCase === 'study' ? [{ label: 'Chapter and Topic', caption: 'Choose study material from Syllabus Tracker', kind: 'select' as const }] : []),
      { label: 'Save as preset', caption: 'Save the current timetable for reuse', kind: 'action' },
      { label: 'Manage presets', caption: 'Rename, update or remove a custom preset', kind: 'action' },
      { label: 'Duplicate day', caption: 'Copy the schedule from one day to another', kind: 'action' },
    ],
  },
  {
    id: 'focus', view: 'focus', title: 'Focus Timer, Stopwatch & Mobile PWA Focus Lock', icon: Timer, screen: 'Focus Timer',
    steps: [
      'Choose Timer or Stopwatch, select a focus category and press Start. Set a duration for Timer.',
      'Use Pause and Start to pause or resume. Select Reset to save or discard elapsed work time, or to stop a break and end the cycle.',
      'In Settings → Preferences, turn on Pomodoro Cycle mode and choose short and long break lengths and how many work sessions precede a long break. Start Timer to alternate automatically. Breaks stay out of the Study Log.',
      'Scheduler keeps the screen awake during an active timer where the browser supports it. Allow Browser notifications in Preferences to receive timer and break alerts.',
      'When Scheduler is installed as a Mobile PWA (home-screen standalone app on a phone or tablet), countdown Timer adds Strict Focus Lock. Turn it on before starting and optionally pledge distractions to avoid (such as YouTube, Instagram, Reels / Shorts, WhatsApp, Games, or custom tags saved on your device).',
      'Choose Accountability mode to count app switches and away time with return warnings, or Strict Regain mode for a 10-second return grace period after which leaving longer ends the session as Interrupted with no completion credit.',
      'Focus Lock hides navigation and guards against accidental swipe-back. Switch tracking and return nudges apply while the countdown runs. Use Enable return nudge notifications in the setup panel to allow alerts.',
      'Pause keeps the lock screen open. Press and hold the Hold to Give Up button for 3 seconds using touch, Space or Enter, then choose a reason. The Study Log marks the session Interrupted. After a Pomodoro break, press Start in Timer to begin the next locked work session.',
      'Save your default Focus Lock behavior in Settings → Preferences on your Mobile PWA. Scheduler tracks when you leave the PWA. Blocking external apps such as YouTube or Instagram requires a native Play Store or App Store build.',
      ...(useCase === 'study' ? [
        'Link a syllabus chapter or select a revision plan and chapter before starting.',
        'After a linked session finishes, use Session follow-up to save a note or check off a syllabus sub-topic or an R1, R2 or R3 revision step. You can skip the prompt.',
      ] : []),
      'Completed countdowns save automatically. Open Study Log to review sessions, Focus Lock switch counts, and any Interrupted runs.',
    ],
    controls: [
      { label: subjectOptions[0] ?? 'Uncategorized', caption: 'Choose a focus ' + labels.category.toLowerCase(), kind: 'select' },
      { label: '00 : 25 : 00', caption: 'Hours, minutes and seconds', kind: 'field' },
      { label: 'Strict Focus Lock', caption: 'Mobile PWA accountability or Strict Regain mode', kind: 'checked' },
      { label: 'Start', caption: 'Start or resume the session', kind: 'action' },
    ],
  },
  {
    id: 'app-changes', title: 'See what changed', icon: History, screen: 'App Changes Log',
    steps: [
      'Open App Changes Log from the desktop top bar or mobile More menu.',
      'Select a timeline entry to read its changes.',
      'Use Refresh to check for updates or select a commit ID to open it on GitHub.',
    ],
    controls: [
      { label: 'Refresh', caption: 'Check GitHub for new commits', kind: 'action' },
    ],
  },
  {
    id: 'settings', view: 'settings', title: 'Customize your workspace in Settings', icon: Settings, screen: 'Settings',
    steps: [
      'Open Settings in the desktop sidebar or under More on mobile.',
      'Use Profile & workspace to edit your profile, categories or planners.',
      'Use Workspace features to choose your tools. Keep Daily Planner, To-do List or both enabled.',
      'Open Preferences for appearance, focus timer defaults and task rollover.',
      'On mobile, open Preferences → Mobile bottom bar to choose up to four shortcuts.',
      'The top bar shows Synced, Saving, Offline, Sync error, or Saved locally. On phones and tablets this may appear as an icon. Tap the Offline or Sync error indicator to retry, or open Account & sync and choose Sync now.',
      'Open Scheduler online first to cache the app and your workspace. You can reopen the workspace and make changes offline on the same browser. Cloud workspaces retry syncing when you reconnect.',
      'Opt in to Browser notifications to receive reminders for pending tests and deadlines due today or tomorrow while Scheduler is open.',
    ],
    controls: [
      { label: 'Workspace features', caption: 'Choose which tools appear in this profile', kind: 'checked' },
      { label: 'Cloud sync is up to date.', caption: 'Check sync status under Account & sync', kind: 'field' },
    ],
  },
  {
    id: 'privacy', view: 'settings', title: 'Privacy, exports & account deletion', icon: Shield, screen: 'Settings',
    steps: [
      'Check Account & sync for pending changes before signing out on a shared device.',
      'Use Reset local workspace under Account & sync to erase data stored in this browser.',
      'In Account & sync → Backups & exports, export an .ics file for this profile’s upcoming tests, deadlines and sessions. It includes up to 90 days of automatically generated timetable slots. Import the file into Google Calendar or Apple Calendar.',
      'Use Export workspace JSON to save your profiles, settings, schedules and history to a file. Use Import workspace JSON and confirm to replace your current workspace with a backup. Signed-in restores sync to your account.',
      'Keep your backup file private. It contains your workspace data, including profile details.',
      'Go to Account & sync → Danger zone, select Delete Account, and type DELETE. This permanently erases your account and workspace.',
    ],
    controls: [
      { label: 'Sync now', caption: 'Retry saving pending cloud changes', kind: 'action' },
      { label: 'Delete Account', caption: 'Permanently remove your Scheduler account and workspace', kind: 'action' },
    ],
  },
] satisfies GuideSection[]).filter(({ id, view }) => {
  if (view && !isViewAvailable(view) && id !== 'daily-attendance') return false;
  if (id === 'deadlines') return isReviewUseCase(useCase);
  if (id === 'tests') return hasAcademicTracking || useCase === 'study';
  return true;
});

function Walkthrough({ section, dark }: { section: GuideSection; dark: boolean }) {
  const { screen, controls, icon: Icon, chart } = section;
  return <figure className="guide-preview" data-appearance={dark ? 'dark' : 'light'}>
    <figcaption>{dark ? 'Dark mode' : 'Light mode'}</figcaption>
    <div className="guide-preview-screen">
      <div className="guide-preview-header"><Icon size={15} aria-hidden="true" />{screen}</div>
      <div className="guide-preview-content">
        {chart && <svg viewBox="0 0 140 38" role="img" aria-label="Example performance chart">
          <path d="M0 36H140M0 18H140" stroke="var(--guide-border)" fill="none" />
          <path d="M4 29L38 23L72 27L106 8L136 4" stroke="var(--guide-chart)" strokeWidth="3" fill="none" />
        </svg>}
        {controls.map(({ label, caption, kind }) => <div key={label}>
          <div className="guide-preview-control" data-kind={kind}>
            {kind === 'checked' && <span aria-hidden="true">☑</span>}
            {!kind && <Pencil size={12} aria-hidden="true" />}
            {label}
            {kind === 'select' && <ChevronDown size={12} aria-hidden="true" className="ml-auto shrink-0" />}
          </div>
          <p className="guide-preview-caption">{caption}</p>
        </div>)}
      </div>
    </div>
  </figure>;
}

function ThemedWalkthrough({ section, theme }: { section: GuideSection; theme: ThemeMode }) {
  const [previewTheme, setPreviewTheme] = useState(theme);
  return <div className="min-w-0 space-y-2">
    <div role="group" aria-label="Preview theme" className="flex flex-wrap gap-1">
      <Button size="sm" variant={previewTheme === 'light' ? 'secondary' : 'ghost'}
        aria-pressed={previewTheme === 'light'} onClick={() => setPreviewTheme('light')}>Light preview</Button>
      <Button size="sm" variant={previewTheme === 'dark' ? 'secondary' : 'ghost'}
        aria-pressed={previewTheme === 'dark'} onClick={() => setPreviewTheme('dark')}>Dark preview</Button>
    </div>
    <Walkthrough section={section} dark={previewTheme === 'dark'} />
  </div>;
}

const quickStart = [
  { id: 'account-profile', label: 'Set up your profile', icon: UserRound },
  { id: 'daily-attendance', label: 'Plan your week', icon: CalendarDays },
  { id: 'focus', label: 'Log a focus session', icon: Timer },
];

export function UserGuideView({ onOpenWeeklyPlanner }: { onOpenWeeklyPlanner: () => void }) {
  const workspace = useScheduler();
  const { setActiveView, isViewAvailable } = workspace;
  const { theme } = useTheme();
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<string>();
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const heading = useRef<HTMLHeadingElement>(null);
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matching = guideSections(workspace).filter(({ title, screen, steps, controls }) => {
    const content = [title, screen, ...steps, ...controls.flatMap(({ label, caption }) => [label, caption])].join(' ').toLowerCase();
    return terms.every((term) => content.includes(term));
  });
  const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
  useEffect(() => { heading.current?.focus(); }, []);

  return <article className="mx-auto max-w-5xl space-y-5 pb-8" aria-labelledby="scheduler-guide-title">
    <header className="manual-hero relative overflow-hidden rounded-[28px] border border-border-subtle p-5 sm:p-8">
      <div className="relative z-10 max-w-xl">
        <span className="mb-4 grid size-11 place-items-center rounded-2xl bg-bg-card text-success-text"><BookOpen size={23} aria-hidden="true" /></span>
        <h1 id="scheduler-guide-title" ref={heading} tabIndex={-1} className="text-3xl font-extrabold tracking-tight sm:text-4xl">{userGuideLabel}</h1>
        <p className="mt-2 text-sm leading-relaxed text-text-secondary">Get from your first plan to your first focus session with short, hands-on walkthroughs.</p>
      </div>
      <div className="manual-hero-art hidden sm:grid" aria-hidden="true"><CalendarDays size={48} /><CheckCircle2 size={25} /></div>
      <div className="relative z-10 mt-5 grid gap-2 sm:grid-cols-3" aria-label="Quick start">
        {quickStart.filter(({ id }) => id !== 'focus' || isViewAvailable('focus')).map(({ id, label, icon: Icon }) => <button key={id} type="button" className="manual-quick"
          onClick={() => {
            setQuery('');
            setExpanded(id);
            requestAnimationFrame(() => {
              const target = document.getElementById('guide-' + id);
              target?.scrollIntoView({ block: 'start' });
              target?.focus({ preventScroll: true });
            });
          }}>
          <Icon size={17} className="shrink-0 text-success-text" aria-hidden="true" />
          {label}<ArrowUpRight size={14} className="ml-auto shrink-0" aria-hidden="true" />
        </button>)}
      </div>
    </header>

    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="relative w-full max-w-md">
        <Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" />
        <Input type="search" className="rounded-full pl-10" aria-label="Search the user guide" placeholder="Search the guide" value={query}
          onChange={(event) => setQuery(event.target.value)} />
      </div>
      <p className="hidden text-xs text-text-secondary lg:block">Open Universal Search with <kbd className="topbar-shortcut">{shortcut}</kbd></p>
    </div>

    {terms.length > 0 && <p role="status" className="text-xs text-text-secondary">{matching.length} matching {matching.length === 1 ? 'topic' : 'topics'}</p>}
    {matching.length === 0 && <p className="rounded-2xl border border-dashed border-border-subtle p-5 text-sm">No matching guide topics. Try a feature name such as Stopwatch or Timetable.</p>}
    <div className="grid gap-2.5">
      {matching.map((section) => {
        const { id, icon: Icon, view, steps } = section;
        const open = expanded === id || (terms.length > 0 && expanded === undefined && matching[0] === section);
        const progress = steps.filter((_, index) => checked[id + index]).length;
        return <section key={id} className="mobile-glass-card overflow-hidden rounded-2xl border border-border-subtle bg-bg-card">
          <h2>
            <button type="button" id={'guide-' + id} aria-expanded={open} aria-controls={'guide-panel-' + id}
              onClick={() => setExpanded(open ? '' : id)} className="manual-topic flex w-full items-center gap-3 p-3 text-left sm:p-4">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-success-bg text-success-text"><Icon size={18} aria-hidden="true" /></span>
              <span className="min-w-0 flex-1 text-sm font-extrabold sm:text-base">{section.title}</span>
              {progress > 0 && <span className="shrink-0 text-xs font-semibold tabular-nums text-text-secondary">{progress}/{steps.length}</span>}
              <ChevronDown size={17} aria-hidden="true" className="manual-chevron shrink-0 text-text-secondary" />
            </button>
          </h2>
          <div id={'guide-panel-' + id} hidden={!open}>
            {open && <div className="grid gap-4 border-t border-border-subtle p-3 sm:p-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <div className="min-w-0 space-y-4">
                <ul className="space-y-2">
                  {steps.map((step, index) => <li key={step}>
                    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-bg-elevated px-3 py-2 text-sm leading-snug">
                      <input type="checkbox" className="mt-1 size-4 shrink-0 accent-accent-primary" checked={Boolean(checked[id + index])}
                        onChange={(event) => setChecked((previous) => ({ ...previous, [id + index]: event.target.checked }))} />
                      {step}
                    </label>
                  </li>)}
                </ul>
                {view && isViewAvailable(view) &&
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => setActiveView(view)}>Try it <ArrowUpRight size={15} /></Button>
                    {id === 'daily-attendance' && <Button size="sm" variant="outline" onClick={onOpenWeeklyPlanner}>Open Weekly Planner</Button>}
                  </div>}
              </div>
              <ThemedWalkthrough key={theme} section={section} theme={theme} />
            </div>}
          </div>
        </section>;
      })}
    </div>
  </article>;
}
