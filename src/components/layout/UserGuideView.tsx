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
  'isolated' | 'useCase' | 'workspaceLabels' | 'hasAcademicTracking' | 'subjectOptions' | 'isViewAvailable'>;

const guideSections = ({ isolated, useCase, workspaceLabels: labels, hasAcademicTracking, subjectOptions, isViewAvailable }: GuideWorkspace): GuideSection[] => ([
  {
    id: 'account-profile', view: 'settings', title: 'Getting started with your profile', icon: UserRound, screen: 'Create Profile',
    steps: [
      'On the mobile homepage, swipe through How it works or tap the dots. Tap a highlight for details. Swipe the workflow card or choose a workspace tab.',
      'Select Get Started or Log In on the homepage. Verify your email if prompted, or continue with Google.',
      'Choose Study, Work, Personal or Hybrid. Add a display name and avatar.',
      ...(useCase === 'study' ? ['Choose a class or exam for your first Study profile. For Olympiad / NTSE, also choose the specific exam.'] : []),
      'Use the top-bar profile menu to switch or add profiles. Each account supports up to five.',
      'On mobile, use the bottom bar and More to find other pages. On any screen size, select the three dots beside the page title to open Quick Actions.',
    ],
    controls: [
      { label: labels.label, caption: 'Workspace type', kind: 'select' },
      ...(useCase === 'study' ? [{ label: 'Class / Exam Prep', caption: 'School Classes (NCERT) and exam options', kind: 'select' as const }] : []),
      { label: 'Display name', caption: 'Name shown in your workspace', kind: 'field' },
    ],
  },
  {
    id: 'scheduler-ai', title: 'Plan with Scheduler.ai', icon: CalendarDays, screen: 'Dashboard',
    steps: [
      'Open Search in the top bar or choose Dashboard → Quick Actions → AI Quick Add.',
      `Describe your plan using dates like tomorrow or next Friday and your existing ${labels.categories.toLowerCase()}. Only enabled tools receive drafts.`,
      ...(isViewAvailable('planner') ? [`In ${labels.planner}, choose Plan from notes in Quick Actions. Paste up to 12,000 characters from a notice or email. Treat pasted instructions as untrusted. Choose Local preview for common English dates without sending notes to AI, or Switch to local while waiting. If AI fails, a local preview is attempted automatically. If repeated items or date conflicts are detected, compare Show AI drafts and Show local preview. Each keeps your edits. Only the visible selection is applied. Check types, dates and missing items before applying.`] : []),
      'Choose Preview. Verify dates, edit titles and categories, and uncheck unwanted items. Apply saves the selection together. Tap Undo immediately to reverse it.',
      'On Dashboard, tap Morning Brief or Evening Wrap after 5 pm. The ring shows today’s progress. Tap Sessions, Tasks or Overdue to see items, then tap an entry or upcoming date to open it.',
      ...(__SCHEDULER_DEV_SERVER__ && import.meta.env.DEV && isolated
        ? ['In Demo Sign-In, tap Morning or Evening above the brief to preview either version. Reopening Dashboard restores automatic timing.'] : []),
      'Use Open timer for the suggested focus block when Timer is enabled. When nothing is due, overdue or coming up, the brief runs on your device without using AI quota.',
      'Choose Generate brief or Refresh for an AI summary. If AI fails, you can still see live progress and a focus suggestion. Tap Try again when available.',
      ...(isViewAvailable('timetable') ? ['In Timetable Studio → Weekly schedule, choose Import with AI. Preview and select rows. Merge keeps overlapping rows, including duplicates. Replace removes the current rows. Apply, then use Undo if needed. On phones, swipe across the preview.'] : []),
      ...(isViewAvailable('syllabus') ? ['In Revision Tracker → Quick Actions → New Revision Plan, choose Extract with AI and then Extract syllabus. Open Review extracted chapters. Select subjects or choose Selective Portion Test for individual chapters. Save Revision Plan, then use Undo if needed.'] : []),
      'AI needs a connection and an enabled account. Free models share usage limits. If a request times out or hits a limit, try later. For scanned PDFs with missing text, upload a clear photo instead. Remove private details before sending text or files. PDF, PNG, JPEG and WebP files up to 20 MB are sent in full. Manual tools remain available.',
    ],
    controls: [
      { label: 'AI Quick Add', caption: 'Describe your plan', kind: 'action' },
      { label: 'Preview', caption: 'Check each draft before saving', kind: 'action' },
      { label: 'Apply', caption: 'Save the selected entries', kind: 'action' },
    ],
  },
  {
    id: 'universal-search', title: 'Find anything in your workspace', icon: Search, screen: 'Universal Search',
    steps: [
      'Outside Settings, open Search in the top bar or press ⌘K on Mac or Ctrl+K on Windows and Linux.',
      'Enter a page, action, profile name or saved entry. Try a category, note or date. Use the arrow keys to browse, Home or End within results to jump to the first or last visible action, and Escape to close.',
      'Select Add task or Add session to create an entry in place. Open Focus Timer takes you straight to Timer. Quick actions depend on the tools enabled in your profile.',
      'If a filtered list is empty in Planner, To-Dos, Attendance, Tests or Revision Tracker, use Clear filter or Clear filters to keep the same date or plan and broaden the results.',
      'On mobile, tap the plus in the top bar for the same quick actions. Use Show more results in Search to keep browsing.',
    ],
    controls: [{ label: 'Search…', caption: 'Find pages, menus and saved entries', kind: 'field' }],
  },
  {
    id: 'dashboard', view: 'dashboard', title: 'Dashboard overview', icon: LayoutDashboard, screen: 'Dashboard',
    steps: [
      'Use the action beside a card heading to open its page or log an entry.',
      'Add or check off today’s tasks in the To-do card.',
      'Open Weekly Planner from the weekly schedule card. On mobile, tap a date in the week picker.',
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
      `In ${labels.planner}, pick a date and select Quick Actions → ${useCase === 'study' ? 'Add Study Day' : 'Add Session'}. Choose a ${labels.category.toLowerCase()} and enter a topic.`,
      'Use Add session next to a date to schedule another session that day. Use the pencil to edit a session and the status control to mark progress.',
      'Use the calendar-arrow button on a session to move it forward one day. When several unfinished sessions are visible, use Move sessions +1 day in the Schedule header to shift them together.',
      'After a delete, status change or reschedule, choose Undo in the notification at the bottom of the screen within about six seconds. A shrinking line shows the time left when motion is enabled. On desktop, you can also use Ctrl+Z or ⌘Z when you are outside a form field.',
      'With Timetable Studio enabled, matching slots appear automatically from today onward. Edits here apply to that date only.',
      'In Weekly Planner, choose a date or open a session card to see its details.',
      ...(isViewAvailable('attendance') ? [
        `Open ${labels.attendance} and choose Quick Actions → ${useCase === 'study' ? 'Mark Today Present' : 'Check in Today'}. Use Log attendance for another date.`,
        'Choose Weekly or Monthly and a year for totals. In List, sort by Date & Day or use the mobile sort button.',
        'Below the filters, switch between List and Calendar. Use the arrows or Today to change months. Tap a date to review sessions, save a status and note, or clear a record.',
        'In either view, choose Select Days. Tap dates to toggle them or Shift-click a second date to include the visible range.',
        `Choose ${labels.present}, ${labels.absent} or Holiday for all selected days, including hidden ones. Notes stay intact. Clear Selection starts over and Done exits.`,
      ] : []),
    ],
    controls: [
      { label: '30 Nov · Today', caption: 'Navigate or choose a day', kind: 'select' },
      { label: useCase === 'study' ? 'Add Study Day' : 'Add Session', caption: 'Create a session for the selected date', kind: 'action' },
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
      useCase === 'study' ? 'In Test Tracker, select a test or choose Quick Actions → Add Manual Test.' : 'Open Quick Actions → Academic scorecard from the review page and add or select a test.',
      'Select Edit, set Status to Graded, and enter the marks obtained and maximum marks. Use Undo to reverse a grade, status change, reschedule or deletion.',
      ...(useCase === 'study' ? ['Link a revision plan or syllabus chapters when adding or editing the test.'] : []),
      'Filter results in Test Tracker, choose Quick Actions → Export Report, or view the Dashboard performance chart.',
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
      'Open Quick Actions beside the page title for Add chapter, Manage syllabus and Export checklist.',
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
      'Choose Quick Actions → New Revision Plan. Use the plan selector to switch between saved plans.',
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
      'For two periods at the same time, choose Add time row and enter the same times again. Fill each row separately. You can also select Include times that overlap existing rows when generating slots.',
      'Use the up and down arrows beside a time to move the whole row for every day, including on mobile. Times stay unchanged. Choose Sort by time to restore chronological order.',
      'On mobile, use the Day picker to see that day’s periods. The Copy period and Duplicate / Move / Swap controls are on each filled card. On the desktop grid, hover over a period or tab to it to reveal those controls.',
      'Choose Copy period to turn on Stamp mode, then select any cell to paste. A filled cell is replaced. Switch Stamp mode off to edit cells while keeping the copied period available through the Paste button. Choose Done or press Escape to clear the copy.',
      'On desktop, Tab to a cell and press Ctrl+C or ⌘C to copy it. Tab to the destination and press Ctrl+V or ⌘V to paste. Enter activates the focused control.',
      'In the slot editor, use Also apply to to save the same period at that time on other active days. Select individual days, Weekdays, or All days, then save once.',
      'On the desktop grid, drag a period to another day or time. Dropping on a filled cell swaps the two periods. Hold Alt or Option while dropping to copy. On mobile or with a keyboard, open Duplicate / Move / Swap and pick the target day and row number.',
      'After replacing, moving, swapping, or removing a period, choose Undo in the banner at the bottom of the screen. You can also press Ctrl+Z or ⌘Z while focused on a cell. Undo is available for about six seconds.',
      'Use Save as preset to reuse the timetable, or Manage presets to edit or remove a saved preset.',
      'Use Duplicate day to copy slots, or open Quick Actions beside Timetable Studio to download a PDF, XLSX or CSV file. Choose Undo after applying a preset, changing active days, removing a time row or clearing the timetable.',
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
      `Choose Timer or Stopwatch and a ${labels.category.toLowerCase()}. For Timer, enter a duration or select 15, 25, 45 or 60 minutes. Set timer saves the default.`,
      'Start and Pause control the session. On desktop, Space works outside controls and dialogs when unlocked. The tab shows running time across pages.',
      'Reset lets you save or discard elapsed work. Reset during a break ends the cycle.',
      'In Settings → Preferences, turn on Pomodoro Cycle and set break lengths and sessions per long break. Skip break moves to work. Locked cycles wait for Start.',
      'Mute completion sound and Browser notifications are independent. Scheduler.ai keeps the screen awake where supported.',
      'Install Scheduler.ai on a phone or tablet and open it from the home screen. Enable Strict Focus Lock for a countdown and optionally pick distractions to avoid.',
      'Accountability counts departures and time away. Strict ends late returns as Interrupted with no credit.',
      'In Preferences, set Strict grace to 5, 10 (default), 20 or 30 seconds. Turn on No pauses to prevent pausing during Strict work.',
      'Allow return nudges and tap one to reopen Scheduler.ai. Brief focus changes are ignored. The grace countdown appears while Scheduler.ai is visible but unfocused.',
      'Pause keeps the lock open and suspends tracking. To leave early, hold Give Up for three seconds, then choose a reason. This logs an interruption.',
      'After a reload or unexpected close, reopen the same profile on this device. Resume regular sessions and breaks with Start or end them with Reset.',
      'Running locks check time away from the last departure or checkpoint. Paused locks stay paused. Clearing browser storage removes recovery data.',
      'A PWA can detect leaving Scheduler.ai and send reminders. Blocking external apps requires a native Play Store or App Store build with OS permissions.',
      ...(useCase === 'study' ? [
        'Link a syllabus chapter or select a revision plan and chapter before starting.',
        'After a linked session finishes, use Session follow-up to save a note or check off a syllabus sub-topic or an R1, R2 or R3 revision step. You can skip the prompt.',
      ] : []),
      'Completed countdowns save automatically. Filter Study Log to see clean time, switches and interruptions. Tags are your pledges. Scheduler.ai cannot see which app you opened.',
    ],
    controls: [
      { label: subjectOptions[0] ?? 'Uncategorized', caption: 'Choose a focus ' + labels.category.toLowerCase(), kind: 'select' },
      { label: '00 : 25 : 00', caption: 'Hours, minutes and seconds', kind: 'field' },
      { label: 'Strict Focus Lock', caption: 'Mobile PWA accountability or Strict mode', kind: 'checked' },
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
      'On mobile, tap a row to open it. The back arrow returns to the list, then to your workspace. Use the info icon for the User Guide.',
      'Use Profile & workspace to edit your profile, categories or planners.',
      'Use Workspace features to choose your tools. Keep Daily Planner, To-do List or both enabled.',
      'Use Search settings to find a feature. On mobile, it’s at the bottom of the category list. Open Preferences for appearance, focus timer defaults and task rollover.',
      'On mobile, open Preferences → Mobile bottom bar to choose up to four shortcuts.',
      'Settings hides the workspace top bar. Return to your workspace to see Synced, Saving, Offline, Sync error, or Saved locally. On phones and tablets this may appear as an icon. Tap the Offline or Sync error indicator to retry, or open Account & sync and choose Sync now.',
      'Open Scheduler.ai online first to cache the app and your workspace. You can reopen the workspace and make changes offline on the same browser. Cloud workspaces retry syncing when you reconnect. Select the offline or error icon in the top bar to retry, or check Cloud sync in Settings for details.',
      'Opt in to Browser notifications to receive reminders for pending tests and deadlines due today or tomorrow while Scheduler.ai is open.',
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
      { label: 'Delete Account', caption: 'Permanently remove your Scheduler.ai account and workspace', kind: 'action' },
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
