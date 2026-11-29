import { useEffect, useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import type { ActiveView } from '@/types/scheduler';
import { getWorkspacePages, userGuideLabel } from './workspacePages';

export function UserGuideView() {
  const { useCase, plannerModes, pdfEnabled, workspaceLabels, setActiveView } = useScheduler();
  const heading = useRef<HTMLHeadingElement>(null);
  const pages = getWorkspacePages(useCase, plannerModes, pdfEnabled);
  const hasPlanner = plannerModes.includes('planner');
  const hasTodos = plannerModes.includes('todos');
  const usesReviews = useCase === 'work' || useCase === 'custom';

  useEffect(() => { heading.current?.focus(); }, []);

  const instructions: Record<Exclude<ActiveView, 'guide'>, string> = {
    dashboard: 'Review your progress and check-ins, then use the shortcuts to open your planning tools.',
    planner: `Choose a date and add one or more sessions. Use the completion switches as you work, and open Weekly Planner to review the week by ${workspaceLabels.category.toLowerCase()}.`,
    todos: `Choose a day, enter a task title, and set its ${workspaceLabels.category.toLowerCase()} and priority. Check it off when done. Open tasks roll forward to today.`,
    focus: `Choose a ${workspaceLabels.category.toLowerCase()} and duration, then start the timer. You can pause and resume a session. Completed sessions appear under Recent focus sessions.`,
    attendance: useCase === 'study'
      ? 'Select a date to record attendance. View totals and filter the history to review present or absent days.'
      : 'Select a date to log a check-in, missed day, or holiday. Review the history to see which days you recorded.',
    tests: usesReviews
      ? `Add a ${workspaceLabels.review.toLowerCase()} with a date and ${workspaceLabels.category.toLowerCase()}. Use the status filter to find open entries and mark them complete as you finish them.`
      : 'Add a test or open one from your schedule. Enter the marks earned and the maximum marks once you have the result. Use the export menu to download a report.',
    settings: 'Open Workspace & profile to change the workspace type. Use Planner & focus preferences to choose your planner tools and default focus duration. Manage categories and account options from Settings.',
  };

  return (
    <article className="mx-auto max-w-5xl space-y-8 pb-8" aria-labelledby="scheduler-guide-title">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-text-secondary">{workspaceLabels.label}</p>
        <h1 id="scheduler-guide-title" ref={heading} tabIndex={-1} className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          {userGuideLabel}
        </h1>
      </header>

      <figure aria-labelledby="workspace-page-map" className="rounded-3xl border border-border-subtle bg-bg-card p-4 sm:p-6">
        <figcaption id="workspace-page-map" className="mb-4 text-lg font-bold">Workspace page map</figcaption>
        <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {pages.map(({ id, label, icon: Icon }) => {
            const current = id === 'guide';
            const icon = <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-success-bg text-success-text">
              <Icon size={18} aria-hidden="true" />
            </span>;
            return <li key={id}>
              {current ? (
                <div aria-current="page" className="flex min-h-14 items-center gap-2.5 rounded-2xl border border-accent-primary bg-bg-elevated p-2.5 text-sm font-bold">
                  {icon}<span className="min-w-0 flex-1">{label}</span><span className="text-xs font-medium text-text-secondary">Current page</span>
                </div>
              ) : (
                <button type="button" onClick={() => setActiveView(id)} className="flex min-h-14 w-full items-center gap-2.5 rounded-2xl border border-border-subtle bg-bg-main p-2.5 text-left text-sm font-bold transition-colors hover:bg-bg-elevated focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-primary">
                  {icon}<span className="min-w-0 flex-1">{label}</span><ArrowUpRight size={15} className="shrink-0 text-text-secondary" aria-hidden="true" />
                </button>
              )}
            </li>;
          })}
        </ul>
      </figure>

      <section aria-labelledby="guide-start" className="space-y-3">
        <h2 id="guide-start" className="text-xl font-bold">Getting started</h2>
        <ol className="list-decimal space-y-2 pl-6 leading-relaxed text-text-secondary">
          <li>Create a profile and choose the workspace that fits what you plan to track.</li>
          <li>Turn on a daily planner, a to-do list, or both in Settings. Use the profile menu in the top bar to switch profiles.</li>
          <li>
            {hasPlanner ? `Add your first session in ${workspaceLabels.planner}` : `Add your first task in ${workspaceLabels.todos}`}
            {hasPlanner && hasTodos && ` or create a task in ${workspaceLabels.todos}`}. Return to Dashboard to see your progress.
          </li>
        </ol>
      </section>

      <section aria-labelledby="guide-pages" className="space-y-3">
        <h2 id="guide-pages" className="text-xl font-bold">Using your workspace</h2>
        <div className="divide-y divide-border-subtle rounded-3xl border border-border-subtle bg-bg-card px-4 sm:px-6">
          {pages.map(({ id, label }) => id === 'guide' ? null : (
            <section key={id} className="space-y-1 py-4">
              <h3 className="font-bold">{label}</h3>
              <p className="text-sm leading-relaxed text-text-secondary">{instructions[id]}</p>
            </section>
          ))}
          {pdfEnabled && <section className="space-y-1 py-4">
            <h3 className="font-bold">Import Schedule PDF</h3>
            <p className="text-sm leading-relaxed text-text-secondary">Open Import Schedule PDF from Dashboard, upload your timetable, and check dates, categories, topics, and test flags in the preview. Correct highlighted rows before confirming the import.</p>
          </section>}
        </div>
      </section>
    </article>
  );
}
