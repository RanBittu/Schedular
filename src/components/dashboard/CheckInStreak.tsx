import { Flame } from 'lucide-react';
import { Button, Card } from '@/components/ui/Primitives';
import { useScheduler } from '@/store/SchedulerContext';
import { addDays, toIsoDate } from '@/utils/dateUtils';

export function CheckInStreak() {
  const { db, activeStudent, studentAttendance, today, useCase, setAttendance, setActiveView, workspaceLabels } = useScheduler();
  const personal = useCase === 'personal';
  const dates = new Set(studentAttendance.filter(({ status }) => status === 'present').map(({ date }) => date));
  if (personal) {
    for (const todo of db.todos ?? []) {
      if (todo.studentId === activeStudent.id && todo.completed) dates.add(todo.date);
    }
  }
  const dayAt = (offset: number) => toIsoDate(addDays(new Date(`${today}T12:00:00`), offset));
  let offset = dates.has(today) ? 0 : -1;
  let streak = 0;
  while (dates.has(dayAt(offset))) { streak++; offset--; }
  const checkedIn = studentAttendance.some(({ date, status }) => date === today && status === 'present');
  const heading = personal ? 'Habit Consistency Streak' : useCase === 'study' ? 'Attendance Streak' : 'Check-in Streak';

  return <Card className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
    <div className="flex min-w-0 items-center gap-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-holiday-bg text-holiday-text"><Flame size={22} /></span>
      <div><h2 className="font-bold">{heading}</h2>
        <p className="mt-1 text-sm text-text-secondary">{streak} consecutive {streak === 1 ? 'day' : 'days'}{personal ? ' with a completed task or check-in' : ''}</p>
      </div>
    </div>
    <div className="flex flex-wrap gap-2">
      {useCase !== 'study' && <Button size="sm" variant="secondary" disabled={checkedIn} onClick={() => setAttendance(today, 'present')}>{checkedIn ? 'Checked in today' : 'Check in today'}</Button>}
      <Button size="sm" variant="outline" onClick={() => setActiveView('attendance')}>Open {workspaceLabels.attendance}</Button>
    </div>
  </Card>;
}
