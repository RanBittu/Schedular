import {
  BookOpen, BookOpenCheck, CalendarDays, ClipboardCheck, LayoutDashboard, ListTodo, Settings, Table2, Timer, UserCheck,
} from 'lucide-react';
import { isWorkspaceViewAvailable, workspaceModes } from '@/services/workspaceModes';
import type { ActiveView, OptionalWorkspaceView, PlannerMode, UseCase } from '@/types/scheduler';

export const userGuideLabel = 'User Guide';

export function getWorkspacePages(useCase: UseCase, plannerModes: PlannerMode[], hasAcademicTracking: boolean,
  hiddenViews?: readonly OptionalWorkspaceView[],
) {
  const labels = workspaceModes[useCase];
  const pages: { id: ActiveView; label: string; icon: typeof BookOpen }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'planner', label: labels.planner, icon: CalendarDays },
    { id: 'todos', label: labels.todos, icon: ListTodo },
    { id: 'syllabus', label: 'Syllabus Tracker', icon: BookOpenCheck },
    { id: 'timetable', label: 'Timetable Studio', icon: Table2 },
    { id: 'focus', label: labels.timer, icon: Timer },
    { id: 'attendance', label: labels.attendance, icon: UserCheck },
    { id: 'tests', label: labels.tracker, icon: ClipboardCheck },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'guide', label: userGuideLabel, icon: BookOpen },
  ];
  return pages.filter(({ id }) => isWorkspaceViewAvailable(id, useCase, plannerModes, hasAcademicTracking, hiddenViews));
}
