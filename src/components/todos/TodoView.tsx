import { useState } from 'react';
import { ChevronLeft, ChevronRight, ListTodo, Plus, Trash2 } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { Badge, Button, Card, Input, Select } from '@/components/ui/Primitives';
import { addDays, formatDisplayDate, toIsoDate } from '@/utils/dateUtils';
import type { TodoPriority } from '@/types/scheduler';

const PRIORITY: Record<TodoPriority, 'terracotta' | 'bronze' | 'neutral'> = {
  High: 'terracotta', Medium: 'bronze', Low: 'neutral',
};

export function TodoView() {
  const { activeStudent, db, today, addTodo, toggleTodo, deleteTodo, subjectOptions, subjectStyle, workspaceLabels, useCase } = useScheduler();
  const [pickedDate, setPickedDate] = useState('');
  const [title, setTitle] = useState('');
  const [selectedSubject, setSubject] = useState(subjectOptions[0] ?? '');
  const subject = subjectOptions.includes(selectedSubject) ? selectedSubject : '';
  const [priority, setPriority] = useState<TodoPriority>('Medium');
  const date = pickedDate || today;
  const tasks = (db.todos ?? []).filter((todo) => todo.studentId === activeStudent.id && todo.date === date);
  const completed = tasks.filter((todo) => todo.completed).length;
  const percent = tasks.length ? Math.round(completed / tasks.length * 100) : 0;
  const moveDate = (offset: number) => setPickedDate(toIsoDate(addDays(new Date(`${date}T12:00:00`), offset)));

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">{date === today ? `Today’s ${workspaceLabels.todos}` : workspaceLabels.todos}</h1>
          <p className="mt-1 text-sm text-text-secondary">{formatDisplayDate(date)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button aria-label="Previous day" size="sm" variant="outline" onClick={() => moveDate(-1)}><ChevronLeft size={16} /></Button>
          <Input aria-label="Task date" type="date" value={date} className="w-auto" onChange={(event) => setPickedDate(event.target.value)} />
          <Button aria-label="Next day" size="sm" variant="outline" onClick={() => moveDate(1)}><ChevronRight size={16} /></Button>
          <Button size="sm" variant="outline" onClick={() => setPickedDate('')}>Today</Button>
        </div>
      </header>
      <Card className="space-y-4 p-3 sm:p-5">
        <div>
          <div className="mb-2 flex justify-between text-sm">
            <span className="font-semibold">Daily progress</span>
            <span className="text-text-secondary">{completed} of {tasks.length} complete</span>
          </div>
          <div role="progressbar" aria-label="Daily progress" aria-valuenow={percent} className="h-2 overflow-hidden rounded-full bg-bg-elevated">
            <div className="h-full rounded-full bg-accent-primary transition-all" style={{ width: `${percent}%` }} />
          </div>
        </div>
        {date >= today && (
          <form className="grid gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_9rem_7rem_auto]" onSubmit={(event) => {
            event.preventDefault();
            addTodo({ title, subject, priority, dueDate: date });
            setTitle('');
          }}>
            <Input aria-label="Task title" placeholder={useCase === 'study' ? 'Add a task or revision topic' : 'Add a task'} value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} />
            <Select aria-label={workspaceLabels.category} value={subject} onChange={(event) => setSubject(event.target.value)}>
              <option value="">Uncategorized</option>
              {subjectOptions.map((item) => <option key={item}>{item}</option>)}
            </Select>
            <Select aria-label="Priority" value={priority} onChange={(event) => setPriority(event.target.value as TodoPriority)}>
              {Object.keys(PRIORITY).map((item) => <option key={item}>{item}</option>)}
            </Select>
            <Button type="submit" disabled={!title.trim()}><Plus size={16} />Add</Button>
          </form>
        )}
        {tasks.length === 0 ? (
          <p className="flex items-center justify-center gap-2 rounded-xl bg-bg-elevated p-8 text-sm text-text-secondary">
            <ListTodo size={18} /> No tasks for this date.
          </p>
        ) : (
          <ul className="divide-y divide-border-subtle">
            {tasks.map((task) => (
              <li key={task.id} className="flex items-start gap-1 py-3 sm:gap-3">
                <label className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl hover:bg-bg-elevated">
                  <input type="checkbox" aria-label={`Complete ${task.title}`} checked={task.completed} onChange={() => toggleTodo(task.id)} className="size-5 accent-accent-primary" />
                </label>
                <div className="min-w-0 flex-1 pt-2">
                  <span className={`todo-strike relative break-words text-sm font-semibold after:absolute after:left-0 after:top-1/2 after:h-px after:bg-current after:transition-[width] ${task.completed ? 'text-text-secondary after:w-full' : 'after:w-0'}`}>
                    {task.title}
                  </span>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <Badge><span className="size-2 rounded-full" style={{ backgroundColor: subjectStyle(task.subject).dot }} />{task.subject || 'Uncategorized'}</Badge>
                    <Badge tone={PRIORITY[task.priority]}>{task.priority}</Badge>
                    {task.dueDate < task.date && <Badge tone="neutral" title={`Originally due ${formatDisplayDate(task.dueDate)}`}>Rolled over</Badge>}
                  </div>
                </div>
                <Button aria-label={`Delete ${task.title}`} variant="ghost" size="sm" onClick={() => deleteTodo(task.id)}><Trash2 size={15} /></Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
