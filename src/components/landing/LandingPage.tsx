import { FooterLinks } from '@/components/layout/Footer';
import { FeedbackForm } from './FeedbackForm';
import { SyllabusPreview } from './SyllabusPreview';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import {
  ArrowDown, ArrowUpRight, BookOpen, BookOpenCheck, BriefcaseBusiness, CalendarDays, ChartNoAxesCombined,
  Check, CircleCheck, Leaf, ListTodo, Moon, PenTool, Search, Sparkles, Sun, Table2, Timer,
} from 'lucide-react';
import { SchedulerLogo } from '@/components/ui/SchedulerLogo';
import { formatDuration } from '@/services/focusTime';
import { useTheme } from '@/store/ThemeContext';
import './landing.css';

const workflows = [
  { name: 'Student', icon: BookOpen, title: 'Make space for the way you learn.', text: 'Build your weekly timetable, load a syllabus for your class or exam, and use Syllabus Readiness to see which subject needs attention.', tasks: ['Algebra revision', 'Chemistry practice test', 'Review quiz results'], count: '4 subjects', focus: 'Study session' },
  { name: 'Professional', icon: BriefcaseBusiness, title: 'Give your best work a place to happen.', text: 'Plan deliverables, check in on your progress, and protect time for deep work between meetings.', tasks: ['Draft project brief', 'Client review', 'Send sprint update'], count: '3 projects', focus: 'Deep work' },
  { name: 'Personal / Creator', icon: Leaf, title: 'Build a week that feels like yours.', text: 'Make room for errands, habits, and bigger goals. Check off what you did and pick up where you left off tomorrow.', tasks: ['Morning walk', 'Plan meals for the week', 'Review monthly budget'], count: '4 life areas', focus: 'Routine timer' },
];

const features = [
  {
    title: 'Daily Plans & Recurring To-Dos', text: 'Plan sessions, repeat regular tasks, and move unfinished work forward in one tap.',
    icon: CalendarDays, kind: 'plan',
    details: ['Switch between Daily Planner and Weekly Planner.', 'Choose daily, weekly, or custom repeats, and undo a quick change when plans shift.'],
  },
  {
    title: 'Focus Timer & Stopwatch', text: 'Use Timer to count down a planned session or Stopwatch to see how long open-ended work takes.',
    icon: Timer, kind: 'focus',
    details: ['Use automatic Pomodoro breaks and opt in to completion notifications.', 'Save study time and notes against your syllabus or revision plan.', 'Install Scheduler on your phone to use Focus Lock for an immersive timer with return reminders and app-switch tracking.'],
  },
  {
    title: 'Attendance & Check-ins', text: 'Log attendance or check-ins, follow your streak, and review totals by week or month.',
    icon: CircleCheck, kind: 'streak',
    details: ['Check in for today or log another date with a note.', 'Filter your history by status, including missed days and holidays.'],
  },
  {
    title: 'Test & Progress Analytics', text: 'Explore test scores and trends to see where your next review should focus.',
    icon: ChartNoAxesCombined, kind: 'score',
    details: ['Record scores and revision notes for scheduled or manual tests.', 'Export upcoming tests, deadlines and sessions to Google Calendar or Apple Calendar.'],
  },
];

function FeatureDetails({ items }: { items: string[] }) {
  return <ul className="lp-feature-details" role="list">
    {items.map((item) => <li key={item}><Check size={16} aria-hidden="true" /> <span>{item}</span></li>)}
  </ul>;
}

function FeaturePreview({ kind }: { kind: string }) {
  if (kind === 'plan') return <div className="lp-plan-preview" aria-hidden="true"><span><Check size={15} /> Plan the week</span><span><i /> Finish the brief <small>Rolled over</small></span></div>;
  if (kind === 'focus') return <FocusPreview />;
  if (kind === 'streak') return <div className="lp-streak-preview" aria-hidden="true">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <span key={index}>{day}{index < 4 ? <Check size={12} /> : <i />}</span>)}</div>;
  return <div className="lp-bars" aria-hidden="true">{[34, 49, 45, 65, 58, 78, 94].map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}</div>;
}

const timetableExamples = [
  [['08:30', 'Maths', 'English', 'Science'], ['09:30', 'Science', 'Maths', 'English'], ['10:30', 'English', 'Science', 'Maths']],
  [['09:00', 'Team sync', 'Deep work', 'Team sync'], ['10:00', 'Deep work', 'Client call', 'Deep work'], ['14:00', 'Client call', 'Sprint demo', 'Admin']],
  [['07:00', 'Fitness', 'Learning', 'Fitness'], ['10:00', 'Client work', 'Creative build', 'Client work'], ['16:00', 'Errands', 'Rest', 'Creative build']],
];

function TimetablePreview({ mode = 0 }: { mode?: number }) {
  return (
    <table className="lp-timetable-preview">
      <caption className="sr-only">{workflows[mode].name} sample timetable</caption>
      <thead><tr><th scope="col">Time</th><th scope="col">Mon</th><th scope="col">Tue</th><th scope="col">Wed</th></tr></thead>
      <tbody>{timetableExamples[mode].map(([time, ...slots]) => (
        <tr key={time}>
          <th scope="row">{time}</th>
          {slots.map((slot, index) => <td key={index}><span data-tone={(index + (time.startsWith('09') ? 1 : 0)) % 3}>{slot}</span></td>)}
        </tr>
      ))}</tbody>
    </table>
  );
}

const previewDuration = 25 * 60;

function FocusPreview({ label }: { label?: string }) {
  const [logPrompt, setLogPrompt] = useState(false);
  const [logged, setLogged] = useState(false);
  const [previewRunning, setPreviewRunning] = useState(false);
  const [focusMode, setFocusMode] = useState<'timer' | 'stopwatch'>('timer');
  const [elapsed, setElapsed] = useState(0);
  const timerFinished = focusMode === 'timer' && elapsed >= previewDuration;

  useEffect(() => {
    if (!previewRunning || timerFinished) return;
    const timer = window.setTimeout(() => setElapsed((previous) => previous + 1), 1000);
    return () => window.clearTimeout(timer);
  }, [previewRunning, timerFinished, elapsed]);

  return (
    <div className="lp-mini-focus">
      <div role="group" aria-label="Focus mode" className="lp-focus-modes">
        {(['timer', 'stopwatch'] as const).map((mode) => (
          <button key={mode} type="button" aria-pressed={focusMode === mode} onClick={() => {
            if (focusMode === mode) return;
            setFocusMode(mode);
            setPreviewRunning(false);
            setElapsed(0);
            setLogPrompt(false);
            setLogged(false);
          }}>{mode === 'timer' ? 'Timer' : 'Stopwatch'}</button>
        ))}
      </div>
      <strong className="lp-focus-time" role="timer">{formatDuration(focusMode === 'timer' ? previewDuration - elapsed : elapsed)}</strong>
      {label && <span>{label}</span>}
      {logPrompt ? <div className="lp-focus-log-preview">
        <p>Log this focus session?</p>
        <div className="lp-focus-actions">
          <button type="button" onClick={() => { setLogged(true); setLogPrompt(false); setElapsed(0); }}>Save to Log &amp; Reset</button>
          <button type="button" onClick={() => { setLogPrompt(false); setElapsed(0); }}>Discard &amp; Reset</button>
        </div>
      </div> : <div className="lp-focus-actions">
        <button className="lp-focus-primary" type="button" onClick={() => {
          if (timerFinished) setElapsed(0);
          setLogged(false);
          setPreviewRunning(timerFinished || !previewRunning);
        }}>{previewRunning && !timerFinished ? 'Pause' : elapsed && !timerFinished ? 'Resume' : 'Start'} {focusMode}</button>
        <button type="button" onClick={() => {
          setPreviewRunning(false);
          if (elapsed && !timerFinished) {
            setLogPrompt(true);
          } else {
            setElapsed(0);
          }
        }}>Reset</button>
      </div>}
      {logged && <p role="status">Sample session saved</p>}
    </div>
  );
}

function WorkspacePreview({ workflow = workflows[0], compact = false }: { workflow?: typeof workflows[number]; compact?: boolean }) {
  const [preview, setPreview] = useState<'dashboard' | 'timetable' | 'focus'>(compact ? 'timetable' : 'dashboard')
  const [exampleMode, setExampleMode] = useState(workflows.indexOf(workflow));
  const [done, setDone] = useState<number[]>([0]);
  const card = useRef<HTMLDivElement>(null);

  const tilt = (event: PointerEvent<HTMLDivElement>) => {
    if (compact || event.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    card.current?.style.setProperty('--tilt-x', `${(0.5 - (event.clientY - rect.top) / rect.height) * 9}deg`);
    card.current?.style.setProperty('--tilt-y', `${((event.clientX - rect.left) / rect.width - 0.5) * 12}deg`);
  };
  return (
    <div className={`lp-preview ${compact ? 'lp-preview-compact' : ''}`} onPointerMove={tilt} onPointerLeave={() => {
      card.current?.style.removeProperty('--tilt-x');
      card.current?.style.removeProperty('--tilt-y');
    }}>
      <div className="lp-preview-screen" ref={card}>
        <div className="lp-preview-top"><span><SchedulerLogo size={18} /> Scheduler</span><span className="lp-preview-tag">Sample workspace</span></div>
        {!compact && <div className="lp-preview-tabs" role="group" aria-label="Workspace preview">
          {([
            { id: 'dashboard', name: 'Dashboard', Icon: CalendarDays },
            { id: 'timetable', name: 'Timetable Studio', Icon: Table2 },
            { id: 'focus', name: 'Timer & Stopwatch', Icon: Timer },
          ] as const).map(({ id, name, Icon }) =>
            <button key={id} type="button" aria-pressed={preview === id} onClick={() => setPreview(id)}><Icon size={14} />{name}</button>)}
        </div>}
        {preview === 'dashboard' && <div className="lp-preview-body">
          <div className="lp-preview-heading"><div><small>YOUR WORKSPACE</small><strong>Today’s plan</strong></div><span>{workflow.count}</span></div>
          <div className="lp-mini-week" aria-hidden="true">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) =>
            <div key={index} className={index === 2 ? 'lp-mini-today' : ''}><small>{day}</small><b>{12 + index}</b></div>)}</div>
          <div className="lp-preview-tasks">{workflow.tasks.map((task, index) =>
            <button key={task} type="button" aria-pressed={done.includes(index)} onClick={() => setDone((current) => current.includes(index) ? current.filter((item) => item !== index) : [...current, index])}>
              <span>{done.includes(index) && <Check size={12} />}</span>{task}
            </button>)}</div>
        </div>}
        {preview === 'timetable' && <div className="lp-preview-body">
          <div className="lp-preview-heading"><strong>Timetable Studio</strong><span>PDF · XLSX · CSV</span></div>
          {!compact && <label className="lp-preview-mode">Workspace <select value={exampleMode} onChange={(event) => setExampleMode(Number(event.target.value))}>
            {workflows.map(({ name }, index) => <option key={name} value={index}>{name}</option>)}
          </select></label>}
          <TimetablePreview mode={exampleMode} />
        </div>}
        {!compact && <div hidden={preview !== 'focus'} className="lp-preview-body lp-focus-panel">
          <FocusPreview label={workflow.focus} />
        </div>}
      </div>
    </div>
  );
}

export function LandingPage({ signedIn, local }: { signedIn: boolean; local: boolean }) {
  const { isDark, toggleTheme } = useTheme();
  const [tab, setTab] = useState(0);
  const main = useRef<HTMLElement>(null);
  const start = signedIn || local ? '/app' : '/signup';
  const brandLabel = signedIn ? 'Scheduler dashboard' : 'Scheduler home';
  const work = workflows[tab];

  useEffect(() => {
    if (!main.current || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const elements = main.current.querySelectorAll('.lp-reveal');
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('lp-revealed');
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.14 });
    elements.forEach((element) => {
      if (element.getBoundingClientRect().top >= window.innerHeight) element.classList.add('lp-awaiting-reveal');
      observer.observe(element);
    });
    return () => { observer.disconnect(); elements.forEach((element) => element.classList.remove('lp-awaiting-reveal')); };
  }, []);

  const onTabKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? workflows.length - 1
      : event.key === 'ArrowRight' ? (tab + 1) % workflows.length
      : event.key === 'ArrowLeft' ? (tab + workflows.length - 1) % workflows.length : -1;
    if (index < 0) return;
    event.preventDefault();
    setTab(index);
    document.getElementById(`workflow-tab-${index}`)?.focus();
  };

  return (
    <div className="lp" id="top">
      <header className="lp-nav">
        <a className="lp-wordmark" href={signedIn ? '/app' : '/'} aria-label={brandLabel}><SchedulerLogo size={26} /> Scheduler<span>.</span></a>
        <nav aria-label="Main navigation"><a href="#features">Features</a><a href="#use-cases">Use Cases</a><a href="#how-it-works">How It Works</a></nav>
        <div className="lp-nav-actions">
          <button type="button" className="lp-theme" onClick={toggleTheme} aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}>{isDark ? <Sun size={19} /> : <Moon size={19} />}</button>
          <div className="lp-entry-actions">
            {!signedIn && <a className="lp-login" href="/login">Log In</a>}
            <a className="lp-button lp-button-primary" href={start}>{signedIn || local ? 'Launch App' : 'Get Started'}<ArrowUpRight size={16} /></a>
          </div>
        </div>
      </header>

      <main ref={main}>
        <section className="lp-hero lp-wrap" aria-labelledby="lp-hero-title">
          <div className="lp-hero-copy">
            <div className="lp-eyebrow"><Sparkles size={15} /> A planner for study, work &amp; life</div>
            <h1 id="lp-hero-title">Good plans.<br /><em>Better days.</em></h1>
            <p>Make time for what matters. Plan your week, find your focus, and see the progress you’re making.</p>
            <div className="lp-hero-actions">
              <a className="lp-button lp-button-primary" href={start}>{signedIn ? 'Go to Dashboard' : local ? 'Launch App' : 'Get Started'}<ArrowUpRight size={18} /></a>
              <a className="lp-button lp-button-outline" href="#use-cases">Explore Workspaces<ArrowDown size={17} /></a>
            </div>
          </div>
          <div className="lp-hero-art"><WorkspacePreview /></div>
        </section>

        <section id="features" className="lp-section lp-wrap">
          <div className="lp-section-intro lp-reveal"><div><p className="lp-eyebrow">The toolkit</p><h2>From a full week<br />to <em>one small task.</em></h2></div><p>Build a schedule, sit down to focus, and reflect on what worked. Quick-add a task or session from Search, keep working offline after your first visit, and export a workspace backup from Settings.</p></div>
          <div className="lp-bento">
            <article className="lp-feature lp-feature-timetable lp-reveal">
              <div className="lp-feature-copy">
                <span className="lp-feature-icon"><Table2 size={24} /></span>
                <h3>Timetable Studio</h3>
                <p>Build a recurring week from a study, work, or personal preset and save your own for reuse. Slots appear on matching dates when Daily Planner is enabled. Export your timetable as PDF, Excel, or CSV.</p>
                <FeatureDetails items={['In the Student workspace, choose a chapter and topic from your syllabus when building a study slot.', 'Generate time slots with planned gaps and duplicate a day’s schedule across your week.']} />
              </div>
              <TimetablePreview />
            </article>
            <article id="syllabus-preview" className="lp-feature lp-feature-syllabus lp-reveal" aria-labelledby="lp-syllabus-title">
              <div className="lp-feature-copy">
                <span className="lp-feature-icon"><BookOpenCheck size={24} aria-hidden="true" /></span>
                <h3 id="lp-syllabus-title">Syllabus Tracker</h3>
                <p>In the Student workspace, see which subjects you’ve covered and what needs revision. Send a chapter to your planner or to-do list, log focus time against it, and flag it for revision when a linked test score falls below your threshold.</p>
                <FeatureDetails items={[
                  'Load, copy or paste an entire class or exam preset, or add subjects one at a time. Pick your Class 10 language courses, start with a CUET stream, or choose individual subjects from competitive exam presets like JEE, NEET and UPSC.',
                  'New CBSE Student profiles start with their class preset. Open available NCERT chapter PDFs from the checklist. To start over, restore the default preset from Manage syllabus.',
                  'Choose a class or exam during profile setup to load its syllabus, including Olympiads such as IOQM, NSEJS and SEHSS.',
                  'Follow subjects by textbook and languages by skill. Expand exam units into smaller topics you can complete one at a time.',
                  'Remove selected books, chapters or topics, reset progress, or export your checklist as PDF, Excel or CSV.',
                  'Switch to Revision Tracker to keep a separate plan for each board exam, mock or entrance test. Select the full syllabus or a test portion, track three revision rounds and see readiness on linked tests.',
                  'Spread remaining revision across the days before your exams, log chapter study time with Focus Timer or Stopwatch, and download your plan as PDF or CSV.',
                ]} />
              </div>
              <SyllabusPreview />
            </article>
            {features.map(({ title, text, icon: Icon, kind, details }) => <article className={`lp-feature lp-feature-${kind} lp-reveal`} key={title}>
              <div className="lp-feature-copy">
                <span className="lp-feature-icon"><Icon size={24} /></span>
                <h3>{title}</h3>
                <p>{text}</p>
                <FeatureDetails items={details} />
              </div>
              <div className="lp-feature-demo"><FeaturePreview kind={kind} /></div>
            </article>)}
            <article className="lp-feature lp-feature-search lp-reveal">
              <div className="lp-feature-copy">
                <span className="lp-feature-icon"><Search size={24} /></span>
                <h3>Universal Search</h3>
                <p>Find a page, menu, or saved entry from the top bar in any workspace. Open tasks, timetable slots, check-ins, and more by name or date.</p>
                <FeatureDetails items={['Find planner sessions and tests by category or note.', 'Search for a profile name to switch workspaces.']} />
              </div>
            </article>
          </div>
        </section>

        <section id="use-cases" className="lp-section lp-wrap">
          <div className="lp-workflows lp-reveal">
            <p className="lp-eyebrow">Make it yours</p><h2>Built for every <em>workflow.</em></h2>
            <div role="tablist" aria-label="Workspace examples" className="lp-workflow-tabs" onKeyDown={onTabKey}>
              {workflows.map(({ name, icon: Icon }, index) => <button type="button" role="tab" id={`workflow-tab-${index}`} key={name} aria-controls="workflow-example" aria-selected={index === tab} tabIndex={index === tab ? 0 : -1} onClick={() => setTab(index)}><Icon size={17} aria-hidden="true" /><span>{name}</span></button>)}
            </div>
            <div id="workflow-example" role="tabpanel" aria-labelledby={`workflow-tab-${tab}`} tabIndex={0} className="lp-workflow-panel">
              <div key={work.name} className="lp-workflow-copy">
                <h3>{work.title}</h3><p>{work.text}</p>
                <div className="lp-workflow-actions">
                  <a href={start}>Open your workspace <ArrowUpRight size={17} /></a>
                  {tab === 0 && <a href="#syllabus-preview">Try the syllabus preview <ArrowUpRight size={17} /></a>}
                </div>
              </div>
              <WorkspacePreview key={tab} workflow={work} compact />
            </div>
          </div>
        </section>

        <section id="how-it-works" className="lp-section lp-wrap">
          <div className="lp-section-intro lp-reveal"><div><p className="lp-eyebrow">How it works</p><h2>Start with <em>a plan.</em></h2></div></div>
          <ol className="lp-steps lp-reveal" role="list">
            <li><span aria-hidden="true"><BookOpen size={19} /></span><h3>Choose your mode</h3><p>Set up for school, work, life, or a mix of all three. Show the tools you use in each profile and bring hidden tools back with their saved records.</p></li>
            <li><span aria-hidden="true"><ListTodo size={19} /></span><h3>Build a schedule</h3><p>Build a recurring week with a preset in Timetable Studio, or add individual sessions in Daily Planner.</p></li>
            <li><span aria-hidden="true"><ChartNoAxesCombined size={19} /></span><h3>Track your progress</h3><p>Check off tasks and log focus time with Timer or Stopwatch. In the Student workspace, Syllabus Readiness shows chapter completion and the subject with the lowest completion.</p></li>
          </ol>
        </section>
        <FeedbackForm />
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap">
          <h2>Make tomorrow <em>easier.</em></h2>
          <a className="lp-button" href={start}>{signedIn || local ? 'Launch App' : 'Get Started'} <ArrowUpRight size={18} /></a>
          <div className="lp-footer-bottom">
            <div className="lp-footer-brand">
              <a className="lp-wordmark" href={signedIn ? '/app' : '#top'} aria-label={brandLabel}>
                <SchedulerLogo size={26} /> Scheduler<span>.</span>
              </a>
              <p className="lp-footer-credit">
                <PenTool className="lp-footer-credit-mark" size={16} aria-hidden="true" />
                <span className="lp-footer-credit-text">Created with Love by Ritwik Ranjeet in India</span>
              </p>
            </div>
            <FooterLinks />
          </div>
        </div>
      </footer>
    </div>
  );
}
