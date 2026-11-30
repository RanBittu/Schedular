import { QuickActions } from '@/components/ui/QuickActions';
import { CalendarRange, Plus, Timer, Upload } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { Button } from '@/components/ui/Primitives';
import { HomeLink } from '@/components/ui/HomeLink';
import { CheckInStreak } from './CheckInStreak';
import { KpiBentoRow } from './KpiBentoRow';
import { WeeklyCalendarStrip } from './WeeklyCalendarStrip';
import { TestPerformanceChart } from './TestPerformanceChart';
import { SyllabusGaugeCard } from './SyllabusGaugeCard';
import { UpcomingAndCatchUpCard } from './UpcomingAndCatchUpCard';

import { DashboardTodoCard } from './DashboardTodoCard';

interface DashboardViewProps {
  onOpenPdfImport: () => void;
  onOpenWeeklyPlanner: () => void;
  onAddSession: (date: string, subject: string) => void;
}

export function DashboardView({ onOpenPdfImport, onOpenWeeklyPlanner, onAddSession }: DashboardViewProps) {
  const { activeStudent, setActiveView, plannerModes, useCase, pdfEnabled, workspaceLabels } = useScheduler();

  const hasDailyPlanner = plannerModes.includes('planner');
  const hasTodoList = plannerModes.includes('todos');
  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Page Hero Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 break-words">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#2B2D26] dark:text-text-primary">
            Dashboard
          </h1>
          <p className="text-sm text-[#6B705C] dark:text-text-secondary mt-0.5">
            {useCase === 'study' ? 'Plan, track attendance, and analyze test readiness for ' : 'Your workspace for '}
            <span className="font-semibold text-[#2B2D26] dark:text-text-primary">
              {activeStudent.name}
            </span>
            .
          </p>
        </div>

        <QuickActions>
          <HomeLink />
          {pdfEnabled && <Button variant="primary" onClick={onOpenPdfImport}>
            <Upload className="h-4 w-4" />
            Import Schedule PDF
          </Button>}
          {useCase !== 'personal' && <Button variant="outline" onClick={() => setActiveView('tests')}>
            <Plus className="h-4 w-4" />
            {useCase === 'study' ? 'Log Test Score' : `Open ${workspaceLabels.tracker}`}
          </Button>}
          {hasDailyPlanner && <Button variant="secondary" onClick={onOpenWeeklyPlanner}>
            <CalendarRange className="h-4 w-4" />
            Weekly Planner
          </Button>}
        </QuickActions>
      </div>

      {/* 4-Column Top Summary Bento Grid */}
      {useCase === 'study' && <KpiBentoRow />}
      <CheckInStreak />

      {hasTodoList && <DashboardTodoCard key={activeStudent.id} />}

      {/* 7-Day Interactive Weekly Plan Calendar Strip */}
      {hasDailyPlanner && <WeeklyCalendarStrip onOpenWeeklyPlanner={onOpenWeeklyPlanner} onAddSession={onAddSession} />}

      {useCase !== 'personal' && <div className={`grid gap-5 ${useCase === 'study' ? 'xl:grid-cols-[7fr_5fr]' : ''}`}>
        {useCase === 'study' && <div className="flex min-w-0"><TestPerformanceChart /></div>}
        <div className="flex min-w-0"><UpcomingAndCatchUpCard /></div>
      </div>}

      {/* Bottom grid: syllabus progress plus a dedicated timer-page shortcut. */}
      <div className={`grid grid-cols-1 gap-5 ${hasDailyPlanner ? "lg:grid-cols-12" : ""}`}>
        {hasDailyPlanner && <div className="min-w-0 lg:col-span-7">
          <SyllabusGaugeCard />
        </div>}
        <div className={hasDailyPlanner ? "min-w-0 lg:col-span-5" : "min-w-0"}>
          <button
            type="button"
            onClick={() => setActiveView('focus')}
            className="group flex min-h-[250px] w-full flex-col items-start justify-between rounded-[20px] bg-gradient-to-br from-[#23261E] via-[#2F3625] to-[#424D33] p-6 text-left text-[#FEFAE0] shadow-card"
          >
            <span className="rounded-xl bg-[#CCD5AE]/15 p-3 text-[#DDA978]"><Timer className="h-6 w-6" /></span>
            <div>
              <p className="text-xl font-extrabold">{workspaceLabels.timer}</p>
              <p className="mt-1 text-sm text-[#CCD5AE]">Open a calm, full-page focus session with custom minutes and progress tracking.</p>
            </div>
            <span className="text-sm font-bold text-[#FEFAE0] group-hover:text-[#DDA978]">Open {workspaceLabels.timer} →</span>
          </button>
        </div>
      </div>
    </div>
  );
}
