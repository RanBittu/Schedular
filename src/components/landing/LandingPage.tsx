import { FooterLinks } from '@/components/layout/Footer';
import { FeedbackForm } from './FeedbackForm';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import {
  ArrowDown, ArrowRight, ArrowUpRight, BookOpen, BriefcaseBusiness, CalendarDays, ChartNoAxesCombined,
  Check, CircleCheck, FileUp, Heart, Leaf, ListTodo, Moon, Play, Sparkles, Sun, Timer,
} from 'lucide-react';
import { SchedulerLogo } from '@/components/ui/SchedulerLogo';
import { formatDuration } from '@/services/focusTime';
import { useTheme } from '@/store/ThemeContext';
import './landing.css';

const workflows = [
  { name: 'Study', icon: BookOpen, title: 'Make space for the way you learn.', text: 'Import a timetable, set aside time for revision, and see how your test scores and attendance change over time.', tasks: ['Algebra revision', 'Chemistry practice test', 'Review quiz results'], count: '4 subjects', focus: 'Study session' },
  { name: 'Work', icon: BriefcaseBusiness, title: 'Give your best work a place to happen.', text: 'Plan deliverables, check in on your progress, and protect time for deep work between meetings.', tasks: ['Draft project brief', 'Client review', 'Send sprint update'], count: '3 projects', focus: 'Deep work' },
  { name: 'Personal Tasks', icon: Leaf, title: 'Build a week that feels like yours.', text: 'Make room for errands, habits, and bigger goals. Check off what you did and pick up where you left off tomorrow.', tasks: ['Morning walk', 'Plan meals for the week', 'Review monthly budget'], count: '4 life areas', focus: 'Routine timer' },
];

const features = [
  { title: 'Smart PDF Timetable Sync', text: 'Turn a timetable PDF into editable planner entries and sync scheduled tests in one pass.', icon: FileUp, kind: 'pdf' },
  { title: 'Daily Planner & To-do List', text: 'Give structured sessions and smaller tasks their own place in your day.', icon: CalendarDays, kind: 'plan' },
  { title: 'Focus Timer', text: 'Pick a category, set the time, and give one task your full attention.', icon: Timer, kind: 'focus' },
  { title: 'Attendance & Streaks', text: 'Log check-ins and see how consistently you show up.', icon: CircleCheck, kind: 'streak' },
  { title: 'Score & Progress Tracking', text: 'See how your results change and decide what to work on next.', icon: ChartNoAxesCombined, kind: 'score' },
];

function FeaturePreview({ kind }: { kind: string }) {
  if (kind === 'pdf') return <div className="lp-pdf-preview" aria-hidden="true"><span><FileUp size={18} /> timetable.pdf</span><ArrowRight size={18} /><span><CalendarDays size={18} /> Schedule</span></div>;
  if (kind === 'plan') return <div className="lp-plan-preview" aria-hidden="true"><span><Check size={15} /> Plan the week</span><span><i /> Review today's priorities</span></div>;
  if (kind === 'focus') return <div className="lp-focus-preview" aria-hidden="true">00:25:00 <span><Play size={14} fill="currentColor" /></span></div>;
  if (kind === 'streak') return <div className="lp-streak-preview" aria-hidden="true">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <span key={index}>{day}{index < 4 ? <Check size={12} /> : <i />}</span>)}</div>;
  return <div className="lp-bars" aria-hidden="true">{[34, 49, 45, 65, 58, 78, 94].map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}</div>;
}

function WorkspacePreview({ workflow = workflows[0], compact = false }: { workflow?: typeof workflows[number]; compact?: boolean }) {
  const [preview, setPreview] = useState<'dashboard' | 'focus' | 'pdf'>('dashboard');
  const [done, setDone] = useState<number[]>([0]);
  const [previewRunning, setPreviewRunning] = useState(false);
  const [seconds, setSeconds] = useState(25 * 60);
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!previewRunning || seconds === 0) return;
    const timer = window.setTimeout(() => setSeconds((previous) => previous - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [previewRunning, seconds]);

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
        {!compact && <div className="lp-preview-tabs" aria-label="Dashboard preview">
          {([{ id: 'dashboard', name: 'Dashboard', Icon: CalendarDays }, { id: 'focus', name: 'Focus Timer', Icon: Timer }, { id: 'pdf', name: 'PDF Sync', Icon: FileUp }] as const).map(({ id, name, Icon }) =>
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
        {preview === 'focus' && <div className="lp-preview-body lp-mini-focus">
          <Timer size={22} /><strong>{formatDuration(seconds)}</strong>
          <span>{workflow.focus}</span>
          <button className="lp-button lp-button-primary" type="button" onClick={() => {
            if (!seconds) { setSeconds(25 * 60); setPreviewRunning(true); }
            else setPreviewRunning((running) => !running);
          }}>{previewRunning && seconds ? 'Pause timer' : 'Start timer'}</button>
        </div>}
        {preview === 'pdf' && <div className="lp-preview-body lp-mini-pdf">
          <div className="lp-preview-heading"><div><small>TIMETABLE PREVIEW</small><strong>Import review</strong></div><span>Ready to sync</span></div>
          <FeaturePreview kind="pdf" />
          <div className="lp-preview-tasks"><span><Check size={14} /> Monday · Maths · Algebra</span><span><Check size={14} /> Wednesday · Science · Practice test</span></div>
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
            {!signedIn && !local && <a className="lp-login" href="/login">Log In</a>}
            <a className="lp-button lp-button-primary" href={start}>{signedIn || local ? 'Launch App' : 'Get Started'}<ArrowUpRight size={16} /></a>
          </div>
        </div>
      </header>

      <main ref={main}>
        <section className="lp-hero lp-wrap" aria-labelledby="lp-hero-title">
          <div className="lp-hero-copy">
            <div className="lp-eyebrow"><Sparkles size={15} /> A planner for study, work & life</div>
            <h1 id="lp-hero-title">Good plans.<br /><em>Better days.</em></h1>
            <p>Make time for what matters. Plan your week, find your focus, and see the progress you’re making.</p>
            <div className="lp-hero-actions">
              <a className="lp-button lp-button-primary" href={start}>{signedIn ? 'Go to Dashboard' : local ? 'Launch App' : 'Start Planning Free'}<ArrowUpRight size={18} /></a>
              <a className="lp-button lp-button-outline" href="#use-cases">Explore Demo<ArrowDown size={17} /></a>
            </div>
          </div>
          <div className="lp-hero-art"><WorkspacePreview /></div>
        </section>

        <section id="features" className="lp-section lp-wrap">
          <div className="lp-section-intro lp-reveal"><div><p className="lp-eyebrow">The toolkit</p><h2>From a full week<br />to <em>one small task.</em></h2></div><p>Build a schedule, sit down to focus, and reflect on what worked. Your plans and progress stay together.</p></div>
          <div className="lp-bento">
            {features.map(({ title, text, icon: Icon, kind }) => <article className={`lp-feature lp-feature-${kind} lp-reveal`} key={title}>
              <span className="lp-feature-icon"><Icon size={24} /></span><h3>{title}</h3><p>{text}</p><FeaturePreview kind={kind} />
            </article>)}
          </div>
        </section>

        <section id="use-cases" className="lp-section lp-wrap">
          <div className="lp-workflows lp-reveal">
            <p className="lp-eyebrow">Make it yours</p><h2>Built for every <em>workflow.</em></h2>
            <div role="tablist" aria-label="Workspace examples" className="lp-workflow-tabs" onKeyDown={onTabKey}>
              {workflows.map(({ name, icon: Icon }, index) => <button type="button" role="tab" id={`workflow-tab-${index}`} key={name} aria-controls="workflow-example" aria-selected={index === tab} tabIndex={index === tab ? 0 : -1} onClick={() => setTab(index)}><Icon size={17} />{name}</button>)}
            </div>
            <div id="workflow-example" role="tabpanel" aria-labelledby={`workflow-tab-${tab}`} tabIndex={0} className="lp-workflow-panel">
              <div key={work.name} className="lp-workflow-copy"><h3>{work.title}</h3><p>{work.text}</p><a href={start}>Open your workspace <ArrowUpRight size={17} /></a></div>
              <WorkspacePreview key={tab} workflow={work} compact />
            </div>
          </div>
        </section>

        <section id="how-it-works" className="lp-section lp-wrap">
          <div className="lp-section-intro lp-reveal"><div><p className="lp-eyebrow">How it works</p><h2>Start with <em>a plan.</em></h2></div></div>
          <ol className="lp-steps lp-reveal">
            <li><span><BookOpen size={19} /></span><h3>Choose your mode</h3><p>Set up for school, work, life, or a mix of all three.</p></li>
            <li><span><ListTodo size={19} /></span><h3>Import or build a schedule</h3><p>Bring in a study timetable or make your own day by day.</p></li>
            <li><span><ChartNoAxesCombined size={19} /></span><h3>Track your progress</h3><p>Check off tasks, log your focus time, and see what you’ve accomplished.</p></li>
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
                <span className="lp-footer-credit-mark" aria-hidden="true">
                  <Heart size={14} />
                </span>
                <span>
                  <span className="lp-footer-credit-phrase">Created with Love</span>{' '}
                  <span className="lp-footer-credit-byline">by Ritwik Ranjeet in India</span>
                </span>
              </p>
            </div>
            <FooterLinks />
          </div>
        </div>
      </footer>
    </div>
  );
}
