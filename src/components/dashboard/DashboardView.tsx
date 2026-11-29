import { CalendarRange, ListTodo, Plus, Timer, Upload } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { Button, Card } from '@/components/ui/Primitives';
import { KpiBentoRow } from './KpiBentoRow';
import { WeeklyCalendarStrip } from './WeeklyCalendarStrip';
import { TestPerformanceChart } from './TestPerformanceChart';
import { SyllabusGaugeCard } from './SyllabusGaugeCard';
import { UpcomingAndCatchUpCard } from './UpcomingAndCatchUpCard';

interface DashboardViewProps {
  onOpenPdfImport: () => void;
  onOpenWeeklyPlanner: () => void;
}

export function DashboardView({ onOpenPdfImport, onOpenWeeklyPlanner }: DashboardViewProps) {
  const { activeStudent, setActiveView, plannerModes, db, today } = useScheduler();

  const hasDailyPlanner = plannerModes.includes('planner');
  const hasTodoList = plannerModes.includes('todos');
  const tasks = (db.todos ?? []).filter((todo) => todo.studentId === activeStudent.id && todo.date === today);
  const completed = tasks.filter((todo) => todo.completed).length;

  return (
    <div className="space-y-6">
      {/* Page Hero Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 break-words">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#2B2D26] dark:text-text-primary">
            Dashboard
          </h1>
          <p className="text-sm text-[#6B705C] dark:text-text-secondary mt-0.5">
            Plan, track attendance, and analyze test readiness for{' '}
            <span className="font-semibold text-[#2B2D26] dark:text-text-primary">
              {activeStudent.name}
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="primary" onClick={onOpenPdfImport}>
            <Upload className="h-4 w-4" />
            Import Schedule PDF
          </Button>
          <Button variant="outline" onClick={() => setActiveView('tests')}>
            <Plus className="h-4 w-4" />
            Log Test Score
          </Button>
          {hasDailyPlanner && <Button variant="secondary" onClick={onOpenWeeklyPlanner}>
            <CalendarRange className="h-4 w-4" />
            Weekly Planner
          </Button>}
        </div>
      </div>

      {/* 4-Column Top Summary Bento Grid */}
      <KpiBentoRow />

      {hasTodoList && <Card className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-bold"><ListTodo size={18} />Today’s To-Do List</h2>
          <p className="mt-1 text-sm text-text-secondary">{tasks.length ? `${completed} of ${tasks.length} tasks complete` : 'No tasks for today.'}</p>
        </div>
        <Button variant="outline" onClick={() => setActiveView('todos')}>Open To-Do List</Button>
      </Card>}

      {/* 7-Day Interactive Weekly Plan Calendar Strip */}
      {hasDailyPlanner && <WeeklyCalendarStrip onOpenWeeklyPlanner={onOpenWeeklyPlanner} />}

      {/* Middle Bento Grid: Test Performance Chart + Upcoming Tests & Catch-Up Queue */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-stretch">
        <div className="xl:col-span-7 flex min-w-0">
          <TestPerformanceChart />
        </div>
        <div className="xl:col-span-5 flex min-w-0">
          <UpcomingAndCatchUpCard />
        </div>
      </div>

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
              <p className="text-xl font-extrabold">Focus Timer</p>
              <p className="mt-1 text-sm text-[#CCD5AE]">Open a calm, full-page focus session with custom minutes and progress tracking.</p>
            </div>
            <span className="text-sm font-bold text-[#FEFAE0] group-hover:text-[#DDA978]">Open Focus Timer →</span>
          </button>
        </div>
      </div>
    </div>
  );
}
