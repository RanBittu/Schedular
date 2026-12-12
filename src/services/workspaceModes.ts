import type { ActiveView, OptionalWorkspaceView, PlannerMode, UseCase } from '@/types/scheduler';

export const workspaceModes = {
  study: {
    label: 'Study / Academics', short: 'Study', description: 'Classes, revision sessions, and exam prep.',
    category: 'Subject', categories: 'Subjects', topic: 'Chapter or topic', topics: 'Chapters',
    planner: 'Daily Planner', todos: 'To-do List', attendance: 'Attendance Tracker',
    timer: 'Focus Timer', review: 'Test', reviews: 'Tests', tracker: 'Test Tracker',
    upcoming: 'Upcoming Tests', present: 'Present', absent: 'Absent', defaults: 'Default Subjects',
  },
  work: {
    label: 'Work / Projects', short: 'Work', description: 'Sprints, deliverables, meetings, and deep work.',
    category: 'Project', categories: 'Projects', topic: 'Deliverable or milestone', topics: 'Deliverables & Milestones',
    planner: 'Daily Planner', todos: 'To-do List', attendance: 'Work Log',
    timer: 'Focus Timer', review: 'Review', reviews: 'Deadlines & Reviews', tracker: 'Deadlines & Reviews',
    upcoming: 'Upcoming Deadlines & Reviews', present: 'Checked in', absent: 'Missed', defaults: 'Default Work Projects',
  },
  personal: {
    label: 'Personal Tasks / Life', short: 'Personal', description: 'Habits, errands, personal goals, and routines.',
    category: 'Category', categories: 'Categories', topic: 'Activity or routine', topics: 'Activities',
    planner: 'Daily Plan', todos: 'To-do List', attendance: 'Habit Check-ins',
    timer: 'Focus Timer', review: 'Check-in', reviews: 'Check-ins', tracker: 'Test Tracker',
    upcoming: 'Upcoming Check-ins', present: 'Checked in', absent: 'Missed', defaults: 'Default Personal Categories',
  },
  custom: {
    label: 'Hybrid / Custom', short: 'Hybrid', description: 'A flexible workspace for a mix of plans and priorities.',
    category: 'Category', categories: 'Categories', topic: 'Task or milestone', topics: 'Milestones',
    planner: 'Daily Planner', todos: 'To-do List', attendance: 'Check-in Log',
    timer: 'Focus Timer', review: 'Milestone', reviews: 'Milestones', tracker: 'Milestone Tracker',
    upcoming: 'Upcoming Milestones', present: 'Checked in', absent: 'Missed', defaults: 'Default Hybrid Categories',
  },
} as const;

export function getUseCase(value: unknown): UseCase {
  return value === 'work' || value === 'personal' || value === 'custom' ? value : 'study';
}

export function isReviewUseCase(useCase: UseCase): boolean {
  return useCase === 'work' || useCase === 'custom';
}

export function defaultPlannerModes(useCase: UseCase): PlannerMode[] {
  return useCase === 'personal' ? ['todos'] : useCase === 'study' ? ['planner'] : ['planner', 'todos'];
}

export function isWorkspaceViewAvailable(
  view: ActiveView, useCase: UseCase, modes: PlannerMode[], hasAcademicTracking: boolean,
  hiddenViews: readonly OptionalWorkspaceView[] = [],
) {
  if (hiddenViews.some((hiddenView) => hiddenView === view)) return false;
  if (view === 'planner' || view === 'todos') return modes.includes(view);
  if (view === 'syllabus') return useCase === 'study';
  if (view === 'tests') return useCase !== 'personal' || hasAcademicTracking;
  return true;
}
