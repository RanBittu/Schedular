import { FooterLinks } from '@/components/layout/Footer';
import { FeedbackForm } from './FeedbackForm';
import { SyllabusPreview } from './SyllabusPreview';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import {
  ArrowDown, ArrowUpRight, BookOpen, BookOpenCheck, BriefcaseBusiness, CalendarDays, ChartNoAxesCombined,
  Check, CircleCheck, FileText, Layers, Leaf, ListTodo, Moon, PenTool, Plus, Search, Sparkles, Sun, Table2, Timer,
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

const tools = [
  { name: 'Timetable', title: 'Timetable Studio', icon: Table2,
    text: 'Preview a timetable photo or PDF, then merge or replace your week. You can also start from a preset. Save your week as a reusable preset or export it as PDF, XLSX or CSV.',
    note: 'Students can pick a syllabus chapter and topic for each slot. Open a matching date in Daily Planner to work from that schedule.' },
  { name: 'Syllabus', title: 'Syllabus & Revision Tracker', icon: BookOpenCheck,
    text: 'Extract a revision plan outline from a PDF or photo, or choose a class preset. Work through textbooks and language skills, open available NCERT chapter PDFs and tick off topics as you go.',
    note: 'Pick a test portion, track R1–R3 and see readiness on linked tests. Export checklists as PDF, XLSX or CSV and revision plans as PDF or CSV.' },
  { name: 'Attendance', title: 'Attendance & Check-ins', icon: CircleCheck,
    text: 'Review attendance or check-ins in a list or monthly calendar. Add a note to one day or select several dates to update their status together.',
    note: 'Follow your streak and compare weekly or monthly totals.' },
  { name: 'Tests', title: 'Test & Progress Analytics', icon: ChartNoAxesCombined,
    text: 'Record marks and feedback. A linked score below your revision threshold flags the chapter for revision, so you know what to revisit.',
    note: 'Add upcoming tests, deadlines and sessions to Google Calendar or Apple Calendar.' },
];

const highlights = [
  {
    title: 'From notes to a plan',
    text: 'Paste a notice or describe your week. Check the dates, edit the drafts and add only the sessions, tasks or deadlines you want. Undo in one tap.',
    visual: <div className="lp-mode-tiles">
      {[FileText, Sparkles, CalendarDays, Check].map((Icon, index) => <span key={index}><Icon /></span>)}
    </div>,
  },
  {
    title: 'A daily focus block',
    text: 'Open Morning Brief or Evening Wrap to see what’s due, what slipped and where a focus block could help.',
    visual: <div className="lp-rounds"><span><Sun /></span><span><Timer /></span><span><Moon /></span></div>,
  },
  {
    title: 'Four workspace modes',
    text: 'Choose Study, Work, Personal or Hybrid. Hide tools you don’t need and keep their saved records.',
    visual: <div className="lp-mode-tiles">
      {[BookOpen, BriefcaseBusiness, Leaf, Layers].map((Icon, index) => <span key={index}><Icon /></span>)}
    </div>,
  },
  {
    title: 'Three revision rounds',
    text: 'Spread revision across the days before each exam. Track R1, R2 and R3 to see what still needs attention.',
    visual: <div className="lp-rounds">
      {['R1', 'R2', 'R3'].map(round => <span key={round}>{round}</span>)}
    </div>,
  },
  {
    title: 'Strict Mode grace',
    text: 'On the installed mobile PWA, you get 10 seconds to return. Choose 5, 10, 20 or 30 seconds and optionally disable pauses.',
    visual: <div className="lp-grace-dial"><span>10<small>s</small></span></div>,
  },
  {
    title: 'Portable plans',
    text: 'Export timetables and syllabus checklists as PDF, XLSX or CSV. For a full workspace backup, save a JSON file in Settings.',
    visual: <div className="lp-files">
      {['PDF', 'XLSX', 'CSV'].map(type => <span key={type}><FileText />{type}</span>)}
    </div>,
  },
];

const questions = [
  ['Where can I use AI?', 'When enabled, signed-in users can use Quick Add and daily briefs across Study, Work, Personal and Hybrid. Daily Planner turns notes into drafts. Import a timetable photo or PDF in Timetable Studio, or extract chapters for a Study revision plan. Review before saving. AI needs a connection and has shared usage limits.'],
  ['Can I use Scheduler.ai offline?', 'Open your workspace online first so the app and data can be cached. Reopen it in the same browser or installed PWA to work offline. Sign-in, external resources and cloud sync need a connection.'],
  ['Can Focus Lock block other apps?', 'No. An installed mobile PWA can detect when you leave Scheduler.ai and send a return nudge with permission. Accountability records departures. If you return too late, Strict logs an interruption. It also checks the last saved time when you reopen the app. Blocking other apps requires a native Play Store or App Store build with OS permissions.'],
  ['How do sync and backups work?', 'Signed-in workspaces sync changes to the cloud and retry after reconnecting. Check sync status in Settings. Export a workspace backup before replacing data, then restore the JSON file from Settings. Active timer checkpoints stay on this device.'],
  ['Which syllabuses can I start with?', 'Student profiles support CBSE class presets, Class 10 English and Hindi course choices, CUET streams, JEE, NEET, UPSC and Olympiads such as IOQM and NSEJS. Choose a full preset or add individual subjects.'],
  ['Can I keep study, work and personal plans separate?', 'Yes. Create up to five profiles per account. Each has its own schedule and records. Search for a profile by name to switch without signing out.'],
];

function FAQ() {
  const [open, setOpen] = useState<number>();
  return <section className="lp-section lp-wrap lp-faq lp-reveal" aria-labelledby="faq-title">
    <h2 id="faq-title">Frequently Asked <em>Questions</em></h2>
    {questions.map(([question, answer], i) => <div className="lp-question" key={question}>
      <h3><button type="button" aria-expanded={open === i} aria-controls={`answer-${i}`}
        onClick={() => setOpen(open === i ? undefined : i)}>{question}<span aria-hidden="true">+</span></button></h3>
      <div id={`answer-${i}`} aria-hidden={open !== i}><p>{answer}</p></div>
    </div>)}
  </section>;
}

function useToolSelection() {
  const [selected, setSelected] = useState(location.hash === '#syllabus-preview' ? 1 : 0);
  useEffect(() => {
    const selectSyllabus = () => { if (location.hash === '#syllabus-preview') setSelected(1); };
    window.addEventListener('hashchange', selectSyllabus);
    return () => window.removeEventListener('hashchange', selectSyllabus);
  }, []);
  return [selected, setSelected] as const;
}

function Workbench({ selected, setSelected }: { selected: number; setSelected: (index: number) => void }) {
  const { icon: Icon, title, text, note } = tools[selected];
  return <div className="lp-bench">
    <article className="lp-tool lp-reveal" id="syllabus-preview">
      <div role="group" className="lp-segments" aria-label="Explore tools">
        {tools.map(({ name }, index) => <button type="button" key={name}
          onClick={() => setSelected(index)} aria-pressed={selected === index}>{name}</button>)}
      </div>
      <div key={title} className="lp-tool-copy">
        <h3><Icon aria-hidden="true" />{title}</h3><p>{text}</p>
      </div>
      <div className="lp-demo">
        {selected === 0 && <TimetablePreview />}
        <div hidden={selected !== 1}><SyllabusPreview /></div>
        {selected === 2 && <div className="lp-streak-preview" aria-label="Sample week with a four-day streak">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, i) => <span key={i}>{day}{i < 4 ? <Check size={16} /> : <i />}</span>)}
        </div>}
        {selected === 3 && <div className="lp-bars" aria-label="Sample test scores">
          {[34, 49, 45, 65, 58, 78, 94].map((height, i) => <i key={i} style={{ height: `${height}%`, animationDelay: `${i * 45}ms` }} />)}
        </div>}
      </div>
      <p>{note}</p>
    </article>
    <article className="lp-tool lp-time-tool lp-reveal">
      <h3><Timer aria-hidden="true" />Focus Timer &amp; Stopwatch</h3>
      <p>On desktop or mobile, count down a work block with automatic Pomodoro breaks or time an open-ended session. Get completion alerts and log time against a syllabus or revision chapter.</p>
      <FocusPreview />
      <p>On an installed mobile PWA, Focus Lock can nudge you back. Accountability counts switches. Return within the Strict grace period to keep your credit. Only a native app with OS permissions can block other apps.</p>
    </article>
    <article className="lp-small-tool lp-reveal"><h3><ListTodo />Daily Plans &amp; Recurring To-Dos</h3>
      <p><span className="lp-full-text">Map out the week in Weekly Planner and adjust today in Daily Planner. Repeat tasks daily, weekly or on custom days. Roll unfinished tasks forward and use Undo after a quick change.</span><span className="lp-short-text">Plan your week, repeat tasks and roll unfinished work forward. Undo quick changes.</span></p></article>
    <article className="lp-small-tool lp-reveal"><h3><Search />Universal Search</h3>
      <p><span className="lp-full-text">Find pages, menus and saved entries by category, note or date. Add a task or session from the results, or type a profile name to switch workspaces.</span><span className="lp-short-text">Find plans by note or date. Add a task or switch profiles from Search.</span></p></article>
  </div>;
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
      <div className="lp-time-meter" aria-hidden="true"><i style={{width: `${100 * (focusMode === 'timer' ? 1 - elapsed / previewDuration : elapsed % 60 / 60)}%`}} /></div>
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
      {label ? <span>{label}</span> : <div className="lp-metrics">
        <span>Elapsed <b>{formatDuration(elapsed)}</b></span>
        <span>{focusMode === 'timer' ? 'Session' : 'Status'} <b>{focusMode === 'timer' ? '25 min' : previewRunning ? 'Running' : elapsed ? 'Paused' : 'Ready'}</b></span>
      </div>}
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
    card.current?.style.setProperty('--tilt-x', `${(0.5 - (event.clientY - rect.top) / rect.height) * 2}deg`);
    card.current?.style.setProperty('--tilt-y', `${((event.clientX - rect.left) / rect.width - 0.5) * 3}deg`);
  };
  return (
    <div className={`lp-preview ${compact ? 'lp-preview-compact' : ''}`} onPointerMove={tilt} onPointerLeave={() => {
      card.current?.style.removeProperty('--tilt-x');
      card.current?.style.removeProperty('--tilt-y');
    }}>
      <div className="lp-preview-screen" ref={card}>
        <div className="lp-preview-top"><span><SchedulerLogo size={18} /> Scheduler.ai</span><span className="lp-preview-tag">Sample workspace</span></div>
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
          <div className="lp-day-grid">
            <div className="lp-preview-tasks">{workflow.tasks.map((task, index) =>
            <button key={task} type="button" aria-pressed={done.includes(index)} onClick={() => setDone((current) => current.includes(index) ? current.filter((item) => item !== index) : [...current, index])}>
              <span>{done.includes(index) && <Check size={12} />}</span>{task}
            </button>)}</div>
          <div className="lp-day-score">
            <div style={{ background: `conic-gradient(var(--olive) ${100 * done.length / workflow.tasks.length}%, var(--paper) 0)` }}>
              <b>{done.length}/{workflow.tasks.length}</b>
            </div>
            <span>Tasks complete</span>
          </div></div>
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

const setupSteps = [
  { name: 'Choose your mode', detail: 'Create a profile for study, work or life. Keep the tools you use in view and hide the rest.', icon: BookOpen },
  { name: 'Build a schedule', detail: 'Start with a repeating timetable or add a single session for today. Leave room for breaks.', icon: CalendarDays },
  { name: 'Track your progress', detail: 'Check off tasks, log time and review your week. Students can spot gaps in Syllabus Readiness.', icon: ChartNoAxesCombined },
];

function Highlight({ item, index }: { item: typeof highlights[number]; index: number }) {
  const [expanded, setExpanded] = useState(false);
  return <article className="lp-reveal" data-expanded={expanded}>
    <div className="lp-highlight-art" aria-hidden="true">{item.visual}</div>
    <div>
      <h3>{item.title}</h3>
      <button type="button" className="lp-expand" aria-label={item.title} aria-expanded={expanded}
        aria-controls={`highlight-${index}`} onClick={() => setExpanded(!expanded)}><Plus size={16} /></button>
      <p id={`highlight-${index}`}>{item.text}</p>
    </div>
  </article>;
}

export function LandingPage({ signedIn, local }: { signedIn: boolean; local: boolean }) {
  const { isDark, toggleTheme } = useTheme();
  const [tab, setTab] = useState(0);
  const [tool, setTool] = useToolSelection();
  const main = useRef<HTMLElement>(null);
  const start = signedIn || local ? '/app' : '/signup';
  const brandLabel = signedIn ? 'Scheduler.ai dashboard' : 'Scheduler.ai home';
  const work = workflows[tab];
  const swipe = useRef<{ x: number; y: number }>();
  const steps = useRef<HTMLOListElement>(null);
  const [step, setStep] = useState(0);
  const showStep = (index: number) => {
    const track = steps.current;
    if (!track) return;
    track.scrollTo({ left: (track.scrollWidth - track.clientWidth) * index / (track.children.length - 1) });
  };

  useEffect(() => {
    if (!main.current || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const elements = main.current.querySelectorAll('.lp-reveal');
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('lp-revealed');
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.04 });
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
        <a className="lp-wordmark" href={signedIn ? '/app' : '/'} aria-label={brandLabel}><SchedulerLogo size={26} /> Scheduler<span>.ai</span></a>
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
            <div className="lp-orbit" aria-hidden="true"><CalendarDays /><Check /><Timer /></div>
            <h1 id="lp-hero-title">Good plans.<br /><em>Better days.</em></h1>
            <p>Turn a messy note into a plan with AI Quick Add. Review each task, make time for focused work and see your progress.</p>
            <div className="lp-hero-actions">
              <a className="lp-button lp-button-primary" href={start}>{signedIn ? 'Go to Dashboard' : local ? 'Launch App' : 'Get Started'}<ArrowUpRight size={18} /></a>
              <a className="lp-button lp-button-outline" href="#use-cases">Explore Workspaces<ArrowDown size={17} /></a>
            </div>
          </div>
          <div className="lp-hero-art"><div className="lp-frame"><WorkspacePreview /></div></div>
        </section>

        <section id="features" className="lp-section lp-wrap">
          <div className="lp-section-intro lp-reveal"><p className="lp-eyebrow">The toolkit</p>
            <h2>From a full week<br />to <em>one small task.</em><span className="lp-sticker" aria-hidden="true"><Check /></span></h2>
          </div>
          <Workbench selected={tool} setSelected={setTool} />
        </section>

        <section id="how-it-works" className="lp-section lp-wrap">
          <div className="lp-section-intro lp-reveal"><p className="lp-eyebrow">How it works</p>
            <h2><span className="lp-sticker" aria-hidden="true"><CalendarDays /></span>Start with <em>a plan.</em></h2>
          </div>
          <ol className="lp-steps" role="list" ref={steps} onScroll={event => {
            const track = event.currentTarget;
            const distance = track.scrollWidth - track.clientWidth;
            if (distance > 0) setStep(Math.round(track.scrollLeft / distance * (setupSteps.length - 1)));
          }}>
            {setupSteps.map(({name, detail, icon: Icon}, i) => <li className="lp-reveal" key={name}>
              <h3>{name}</h3><p>{detail}</p>
              <div aria-hidden="true"><Icon /><b>0{i + 1}</b><ArrowUpRight /></div>
            </li>)}
          </ol>
          <div className="lp-pagination" role="group" aria-label="Choose setup step">
            {setupSteps.map(({ name }, index) => <button key={name} type="button"
              aria-label={`Step ${index + 1} · ${name}`} aria-current={step === index ? 'step' : undefined}
              onClick={() => showStep(index)} />)}
          </div>
        </section>
        <section className="lp-section lp-wrap lp-highlights" aria-label="Scheduler.ai capabilities">
          {highlights.map((item, index) => <Highlight key={item.title} item={item} index={index} />)}
        </section>

        <section id="use-cases" className="lp-section lp-wrap">
          <div className="lp-workflows lp-reveal">
            <p className="lp-eyebrow">Make it yours</p><h2>Built for every <em>workflow.</em></h2>
            <div role="tablist" aria-label="Workspace examples" className="lp-workflow-tabs" onKeyDown={onTabKey}>
              {workflows.map(({ name, icon: Icon }, index) => <button type="button" role="tab" id={`workflow-tab-${index}`} key={name} aria-controls="workflow-example" aria-selected={index === tab} tabIndex={index === tab ? 0 : -1} onClick={() => setTab(index)}><Icon size={17} aria-hidden="true" /><span>{name}</span></button>)}
            </div>
            <div className="lp-deck">
            <div id="workflow-example" role="tabpanel" aria-labelledby={`workflow-tab-${tab}`} tabIndex={0} className="lp-workflow-panel"
              data-workflow={tab}
              onTouchStart={event => {
                const touch = event.touches[0];
                swipe.current = event.touches.length === 1 && matchMedia('(max-width: 690px)').matches
                  ? { x: touch.clientX, y: touch.clientY } : undefined;
              }}
              onTouchCancel={() => { swipe.current = undefined; }}
              onTouchEnd={event => {
                const origin = swipe.current;
                swipe.current = undefined;
                if (!origin) return;
                const touch = event.changedTouches[0];
                const dx = touch.clientX - origin.x;
                if (Math.abs(dx) < 50 || Math.abs(dx) < 2 * Math.abs(touch.clientY - origin.y)) return;
                setTab(current => (current + (dx < 0 ? 1 : -1) + workflows.length) % workflows.length);
              }}>
              <div key={work.name} className="lp-workflow-copy">
                <h3>{work.title}</h3><p>{work.text}</p>
                <div className="lp-workflow-actions">
                  <a href={start}>Open your workspace <ArrowUpRight size={17} /></a>
                  {tab === 0 && <a href="#syllabus-preview" onClick={() => setTool(1)}>Try the syllabus preview <ArrowUpRight size={17} /></a>}
                </div>
              </div>
              <WorkspacePreview key={tab} workflow={work} compact />
            </div>
            </div>
          </div>
        </section>

        <FAQ />
        <FeedbackForm />
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap">
          <h2>Make tomorrow <em>easier.</em></h2>
          <a className="lp-button" href={start}>{signedIn || local ? 'Launch App' : 'Get Started'} <ArrowUpRight size={18} /></a>
          <div className="lp-footer-bottom">
            <div className="lp-footer-brand">
              <a className="lp-wordmark" href={signedIn ? '/app' : '#top'} aria-label={brandLabel}>
                <SchedulerLogo size={26} /> Scheduler<span>.ai</span>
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
