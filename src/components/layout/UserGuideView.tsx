import { useEffect, useRef } from 'react';
import {
  BookOpen, CalendarDays, ChartNoAxesCombined, ChevronDown, ClipboardCheck, FileUp, LayoutDashboard, ListTodo,
  Pencil, Settings, Timer, UserRound, type LucideIcon,
} from 'lucide-react';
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
};

const sections: GuideSection[] = [
  {
    id: 'account-profile', title: 'Account & profile setup', icon: UserRound, screen: 'Create Profile',
    steps: [
      'Choose Create account on the homepage. Enter your name, email and a password of at least eight characters. Open the verification link in your inbox, then log in if prompted. You can also continue with Google.',
      'Choose Study, Work, Personal or Hybrid. Enter a display name, pick Class / Exam Prep and choose a profile avatar. Study profiles require a class or exam during first-time setup.',
      'Enable Daily Planner, To-do List, or both and finish creating your profile. Use the profile menu in the top bar to switch profiles, add another profile or open Profile & Planners.',
    ],
    controls: [
      { label: 'Study / Academics', caption: 'Workspace type', kind: 'select' },
      { label: 'Class / Exam Prep', caption: 'Grouped school and exam options', kind: 'select' },
      { label: 'Daily Planner', caption: 'Enable the tools you want', kind: 'checked' },
    ],
  },
  {
    id: 'import', title: 'Import a timetable or enter it manually', icon: FileUp, screen: 'Import your timetable PDF',
    steps: [
      'On Dashboard, select Import Schedule PDF. This is available in Study workspaces and in other workspaces with academic PDF sync enabled in Settings.',
      'Select a PDF, PNG, JPEG or WebP up to 20 MB. If shared import is unavailable, open Gemini API key, paste your own key, then retry. Use manual entry in the import dialog if you prefer to type the rows yourself.',
      'In the preview, verify every date, category, topic and test flag. Fix or remove incorrect rows, then confirm. Matching existing sessions are skipped. Test rows appear in the academic scorecard.',
      'To add a single session or several sessions on one date, open Daily Planner, select the day and use Add Session.',
    ],
    controls: [
      { label: 'Import Schedule PDF', caption: 'Dashboard shortcut', kind: 'action' },
      { label: 'Choose a timetable file', caption: 'Upload or use manual entry', kind: 'field' },
      { label: 'Date · Subject · Topic · Test', caption: 'Check extracted rows before confirming', kind: 'field' },
    ],
  },
  {
    id: 'dashboard', title: 'Dashboard overview', icon: LayoutDashboard, screen: 'Dashboard',
    steps: [
      'Start on Dashboard to see check-ins, upcoming items and catch-up work. Study workspaces also show attendance, syllabus progress and recent test results.',
      'When To-do List is enabled, type a task and select Add task to schedule it today. Check or uncheck today’s tasks here or in the full list. View all opens the day-by-day list.',
      'Use the weekly calendar to review sessions or add one to an empty day. Open Weekly Planner to browse the week by category or use the Focus Timer shortcut to start a session.',
    ],
    controls: [
      { label: 'Weekly Planner', caption: 'Open the weekly schedule', kind: 'action' },
      { label: 'Review chapter notes', caption: 'Toggle a task in the Dashboard card', kind: 'checked' },
      { label: 'View all', caption: 'Open To-do List', kind: 'action' },
    ],
  },
  {
    id: 'daily-attendance', title: 'Daily Planner, weekly schedule & attendance', icon: CalendarDays, screen: 'Daily Planner',
    steps: [
      'Choose a date with the calendar or arrows. Select Add Session, enter a category and topic, and flag it as a test or review when applicable. Add more rows for the same day before confirming.',
      'Use completion controls as you work. Open the pencil beside a session in Daily or Weekly Planner to correct its date, category, topic, status or notes. Linked assessments follow session title, date and category changes.',
      'Open Attendance Tracker or your workspace’s check-in page. Select a date and mark it present, absent or holiday. Use the row controls to correct or clear the status and the pencil to edit notes. Filter by status to check your history.',
      'Use the catch-up controls to mark missed work as caught up. To start a new plan, open Profile & Planners → Planner Management. Edit an archive’s name and modes, or reactivate it to work on its saved sessions.',
    ],
    controls: [
      { label: '30 Nov · Today', caption: 'Navigate or choose a day', kind: 'select' },
      { label: 'Add Session', caption: 'Create a session for the selected date', kind: 'action' },
      { label: 'Edit session', caption: 'Open the pencil on a session row' },
      { label: 'Present · Absent · Holiday', caption: 'Set attendance on the check-in page', kind: 'field' },
    ],
  },
  {
    id: 'tasks', title: 'To-do List & task rollover', icon: ListTodo, screen: 'To-do List',
    steps: [
      'Open To-do List and choose today or a future date. Add a title, pick a category and priority, and select Add.',
      'Check a task to complete it or uncheck to reopen it. Use the status filter to show remaining or completed tasks. Select the pencil to change its title, category, priority or due date.',
      'With rollover enabled, unfinished tasks move to today and keep their original due date. To keep unfinished tasks on their scheduled day, turn off Roll unfinished tasks over to today in Settings.',
    ],
    controls: [
      { label: 'All tasks', caption: 'Filter by completion', kind: 'select' },
      { label: 'Revise algebra', caption: 'Check or reopen a task', kind: 'checked' },
      { label: 'Edit task', caption: 'Change its details with the pencil' },
    ],
  },
  {
    id: 'deadlines', title: 'Deadlines & reviews', icon: ClipboardCheck, screen: 'Deadlines & Reviews',
    steps: [
      'In Work, open Deadlines & Reviews. In Hybrid, open Milestone Tracker. Enter a title, choose its category and due date, then select Add.',
      'Use the category and status filters to find an entry. Open Edit to change its details, add notes, choose a priority or set the status.',
      'Use the checkmark to complete an entry and the reopen control to return it to the open list. On Dashboard, review upcoming work and items that need attention.',
    ],
    controls: [
      { label: 'Project · Due date', caption: 'Set the category and date', kind: 'select' },
      { label: 'Add', caption: 'Create the deadline or review', kind: 'action' },
      { label: 'Edit', caption: 'Change priority, notes or status' },
    ],
  },
  {
    id: 'tests', title: 'Test Tracker & performance charts', icon: ChartNoAxesCombined, screen: 'Test Tracker',
    steps: [
      'Open Test Tracker in Study. In a Work or Hybrid workspace with academic PDF sync, open Academic scorecard from the review page.',
      'Add a manual test or find a scheduled assessment. Select Edit, set Status to Graded and enter marks obtained and maximum marks. Add revision notes if useful. If the test was cancelled, choose Not conducted.',
      'Filter by date, category or status to find results. Use Dashboard’s performance chart to review recent graded tests and filter by subject, or export scores from Test Tracker.',
    ],
    controls: [
      { label: 'All subjects', caption: 'Narrow scores or chart results', kind: 'select' },
      { label: 'Edit', caption: 'Set Graded and enter marks' },
    ],
    chart: true,
  },
  {
    id: 'focus', title: 'Focus Timer', icon: Timer, screen: 'Focus Timer',
    steps: [
      'Open Focus Timer and choose a category. Enter the session length in hours, minutes and seconds or use an available preset.',
      'Start the countdown. Pause when you step away and resume to continue. Reset clears the current countdown.',
      'At the end, the timer records the finished session under Recent focus sessions. Change the default duration and ringtone length in Settings.',
    ],
    controls: [
      { label: 'Maths', caption: 'Choose the focus category', kind: 'select' },
      { label: '00 : 25 : 00', caption: 'Hours, minutes and seconds', kind: 'field' },
      { label: 'Start', caption: 'Start or resume the countdown', kind: 'action' },
    ],
  },
  {
    id: 'settings', title: 'Auto-saving settings', icon: Settings, screen: 'Settings & Integrations',
    steps: [
      'Choose your workspace type and planner tools. Keep at least one planner active. Switch Dark mode here or with the theme control in the top bar.',
      'Open Manage profile and planners to update profile details. In the category manager, select Add for a new category or use the pencil to rename or recolor one. Choose Done to close the editor.',
      'Set the focus duration, ringtone length and task rollover preference. Paste or clear a personal Gemini key to update it for this browser. On a phone or tablet use the eye button. On desktop click the field or press Alt+Enter (Option+Return on macOS).',
      'Valid changes save automatically. Check Account & sync for cloud status and use Sync now to retry after a connection error. Account deletion permanently removes your account and workspace.',
    ],
    controls: [
      { label: 'Dark mode', caption: 'Switch theme immediately', kind: 'checked' },
      { label: 'Roll unfinished tasks over to today', caption: 'Choose how overdue tasks behave', kind: 'checked' },
      { label: 'Cloud sync is up to date.', caption: 'Check sync status under Account & sync', kind: 'field' },
    ],
  },
];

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

export function UserGuideView() {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return <article className="mx-auto max-w-6xl space-y-6 pb-8" aria-labelledby="scheduler-guide-title">
    <header className="space-y-2">
      <BookOpen size={24} className="text-accent-primary" aria-hidden="true" />
      <h1 id="scheduler-guide-title" ref={heading} tabIndex={-1} className="text-3xl font-extrabold tracking-tight sm:text-4xl">{userGuideLabel}</h1>
      <p className="text-sm text-text-secondary">Use the steps and screen previews below to set up and use Scheduler.</p>
    </header>
    <nav aria-label="Guide contents" className="flex flex-wrap gap-x-4 gap-y-2 rounded-2xl border border-border-subtle bg-bg-card p-4 text-sm">
      {sections.map(({ id, title }) => <a key={id} href={`#${id}`} className="underline decoration-border-subtle underline-offset-4 hover:decoration-current">{title}</a>)}
    </nav>
    {sections.map((section) => <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`}
      className="grid scroll-mt-4 gap-5 rounded-3xl border border-border-subtle bg-bg-card p-4 sm:p-6 xl:grid-cols-[1fr_1fr]">
      <div>
        <h2 className="mb-3 text-xl font-bold" id={`${section.id}-title`}>{section.title}</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-text-secondary">
          {section.steps.map((step) => <li key={step}>{step}</li>)}
        </ol>
      </div>
      <div className="grid min-w-0 gap-2 min-[480px]:grid-cols-2">
        <Walkthrough section={section} dark={false} />
        <Walkthrough section={section} dark />
      </div>
    </section>)}
  </article>;
}
