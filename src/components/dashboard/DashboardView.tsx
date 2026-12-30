import { AiBrief } from '@/components/ai/AiBrief';
import { AiAddButton } from '@/components/ai/AiDrafts';
import { type SearchRequest, openSearchSection, useSearchRequest } from '@/components/layout/searchNavigation';
import { QuickActions } from '@/components/ui/QuickActions';
import { CalendarRange, Plus, Table2, Timer } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { Button } from '@/components/ui/Primitives';
import { HomeLink } from '@/components/ui/HomeLink';
import type { StudyDayItem } from '@/types/scheduler';
import { CheckInStreak } from './CheckInStreak';
import { KpiBentoRow } from './KpiBentoRow';
import { WeeklyCalendarStrip } from './WeeklyCalendarStrip';
import { TestPerformanceChart } from './TestPerformanceChart';
import { SyllabusGaugeCard } from './SyllabusGaugeCard';
import { UpcomingAndCatchUpCard } from './UpcomingAndCatchUpCard';

import { DashboardTodoCard } from './DashboardTodoCard';

interface DashboardViewProps {
  onNavigate: (request: SearchRequest) => void;
  onOpenWeeklyPlanner: () => void;
  onAddSession: (date: string, subject: string) => void;
  onOpenSession: (item: StudyDayItem) => void;
}

export function DashboardView({ onNavigate, onOpenWeeklyPlanner, onAddSession, onOpenSession }: DashboardViewProps) {
  const { activeStudent, setActiveView, plannerModes, useCase, workspaceLabels, isViewAvailable } = useScheduler();

  const hasDailyPlanner = plannerModes.includes('planner');
  const showProgress = useCase === 'study' ? isViewAvailable('syllabus') : hasDailyPlanner;
  const showTests = useCase !== 'personal' && isViewAvailable('tests');
  const showUpcoming = useCase !== 'personal' && (showTests || hasDailyPlanner);
  const showTestChart = useCase === 'study' && showTests;
  const showFocus = isViewAvailable('focus');
  const hasTodoList = plannerModes.includes('todos');
  useSearchRequest('dashboard', (request) => { if (request.kind === 'section') openSearchSection(request.id); });

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Page Hero Header */}
      <div className="flex items-start justify-between gap-3 md:flex-wrap md:items-center md:gap-4">
        <div className="min-w-0 break-words">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#2B2D26] dark:text-text-primary">
            Dashboard
          </h1>
          <p className="text-sm text-[#6B705C] dark:text-text-secondary mt-0.5">
            Your workspace for{' '}
            <span className="font-semibold text-[#2B2D26] dark:text-text-primary">
              {activeStudent.name}
            </span>
            .
          </p>
        </div>

        <QuickActions>
          <AiAddButton />
          {isViewAvailable('timetable') && <Button variant="outline" onClick={() => setActiveView('timetable')}>
            <Table2 className="h-4 w-4" />
            Timetable Studio
          </Button>}
          <HomeLink />
          {showTests && <Button variant="outline" onClick={() => setActiveView('tests')}>
            <Plus className="h-4 w-4" />
            {useCase === 'study' ? 'Log Test Score' : `Open ${workspaceLabels.tracker}`}
          </Button>}
          {hasDailyPlanner && <Button variant="secondary" onClick={onOpenWeeklyPlanner}>
            <CalendarRange className="h-4 w-4" />
            Weekly Planner
          </Button>}
        </QuickActions>
      </div>

      <AiBrief onNavigate={onNavigate} />

      {/* 4-Column Top Summary Bento Grid */}
      {useCase === 'study' && <KpiBentoRow />}
      {isViewAvailable('attendance') && <CheckInStreak />}

      {hasTodoList && <DashboardTodoCard key={activeStudent.id} />}

      {/* 7-Day Interactive Weekly Plan Calendar Strip */}
      {hasDailyPlanner && <div id="dashboard-calendar" tabIndex={-1}>
        <WeeklyCalendarStrip onOpenWeeklyPlanner={onOpenWeeklyPlanner} onAddSession={onAddSession} onOpenSession={onOpenSession} />
      </div>}

      {showUpcoming && <div className={`grid gap-5 ${showTestChart ? 'xl:grid-cols-[7fr_5fr]' : ''}`}>
        {showTestChart && <div className="flex min-w-0"><TestPerformanceChart /></div>}
        <div className="flex min-w-0"><UpcomingAndCatchUpCard showTests={showTests} /></div>
      </div>}

      {/* Bottom grid: syllabus progress plus a dedicated timer-page shortcut. */}
      {(showProgress || showFocus) && <div className={`grid grid-cols-1 gap-5 ${showProgress && showFocus ? "lg:grid-cols-12" : ""}`}>
        {showProgress && <div className={showFocus ? "min-w-0 lg:col-span-7" : "min-w-0"}>
          <SyllabusGaugeCard />
        </div>}
        {showFocus && <div className={showProgress ? "min-w-0 lg:col-span-5" : "min-w-0"}>
          <button
            type="button"
            onClick={() => setActiveView('focus')}
            className="group flex min-h-[250px] w-full flex-col items-start justify-between gap-4 rounded-[20px] bg-gradient-to-br from-[#23261E] via-[#2F3625] to-[#424D33] p-6 text-left text-[#FEFAE0] shadow-card"
          >
            <span className="rounded-xl bg-[#CCD5AE]/15 p-3 text-[#DDA978]"><Timer className="h-6 w-6" /></span>
            <div>
              <p className="text-xl font-extrabold">{workspaceLabels.timer} &amp; Stopwatch</p>
              <p className="mt-1 text-sm text-[#CCD5AE]">Set a countdown for a planned session, or use the stopwatch to see how long you spend. Save your focus time to the log.</p>
            </div>
            <span className="text-sm font-bold text-[#FEFAE0] group-hover:text-[#DDA978]">Open focus tools →</span>
          </button>
        </div>}
      </div>}
    </div>
  );
}
