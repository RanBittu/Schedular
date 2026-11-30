import { TodoEditor } from '@/components/ui/EntryEditors';
import { FilterDropdown } from '@/components/ui/FilterDropdown';
import { DateOrderButton } from '@/components/ui/DateOrderButton';
import { MetricGrid, MetricTile } from '@/components/ui/MetricGrid';
import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ListTodo, Pencil, Plus, Trash2 } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { Badge, Button, Card, Input, Select } from '@/components/ui/Primitives';
import { addDays, formatDisplayDate, toIsoDate } from '@/utils/dateUtils';
import type { TodoPriority } from '@/types/scheduler';

const PRIORITY: Record<TodoPriority, 'terracotta' | 'bronze' | 'neutral'> = {
  High: 'terracotta', Medium: 'bronze', Low: 'neutral',
};

export function TodoView() {
  const { activeStudent, db, today, addTodo, toggleTodo, deleteTodo, subjectOptions, subjectStyle, workspaceLabels, useCase } = useScheduler();
  const [taskFilter, setTaskFilter] = useState<'all' | 'completed' | 'remaining'>('all');
  const [editingId, setEditingId] = useState<string>();
  const progressBar = useRef<HTMLDivElement>(null);
  const [allDates, setAllDates] = useState(false);
  const [newestFirst, setNewestFirst] = useState(false);
  const [pickedDate, setPickedDate] = useState('');
  const [title, setTitle] = useState('');
  const [selectedSubject, setSubject] = useState(subjectOptions[0] ?? '');
  const subject = subjectOptions.includes(selectedSubject) ? selectedSubject : '';
  const [priority, setPriority] = useState<TodoPriority>('Medium');
  const date = pickedDate || today;
  const tasks = (db.todos ?? [])
    .filter((todo) => todo.studentId === activeStudent.id && (allDates || todo.date === date))
    .sort((a, b) => {
      const order = (a.dueDate || a.date).localeCompare(b.dueDate || b.date);
      return newestFirst ? -order : order;
    });
  const editing = (db.todos ?? []).find((task) => task.id === editingId && task.studentId === activeStudent.id);
  const visibleTasks = taskFilter === 'all' ? tasks : tasks.filter(({ completed }) => completed === (taskFilter === 'completed'));
  const completed = tasks.filter((todo) => todo.completed).length;
  const percent = tasks.length ? Math.round(completed / tasks.length * 100) : 0;
  const selectDate = (value: string) => { setPickedDate(value); setAllDates(false); };
  const moveDate = (offset: number) => selectDate(toIsoDate(addDays(new Date(`${date}T12:00:00`), offset)));

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">{workspaceLabels.todos}</h1>
          <p className="mt-1 text-sm text-text-secondary">{allDates ? 'All dates' : formatDisplayDate(date)}</p>
        </div>
        <div role="group" aria-label="Task date navigation"
          className="grid w-full min-w-0 grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-1.5 md:flex md:w-auto md:flex-wrap md:gap-2">
          <Button aria-label="Previous day" size="sm" variant="outline" onClick={() => moveDate(-1)}><ChevronLeft size={16} /></Button>
          <Input aria-label="Task date" type="date" value={date} className="px-2 md:w-auto md:px-3.5" onChange={(event) => selectDate(event.target.value)} />
          <Button aria-label="Next day" size="sm" variant="outline" onClick={() => moveDate(1)}><ChevronRight size={16} /></Button>
          <Button size="sm" variant="outline" onClick={() => selectDate('')}>Today</Button>
        </div>
      </header>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant={allDates ? 'secondary' : 'outline'}
          aria-pressed={allDates} onClick={() => setAllDates(!allDates)}>All dates</Button>
        {allDates && <DateOrderButton newestFirst={newestFirst} onToggle={() => setNewestFirst(!newestFirst)} />}
      </div>
      <MetricGrid>
        <MetricTile label="Tasks" value={tasks.length}
          onClick={() => setTaskFilter('all')} active={taskFilter === 'all'} />
        <MetricTile label="Completed" value={completed} valueClassName="text-success-text"
          onClick={() => setTaskFilter('completed')} active={taskFilter === 'completed'} />
        <MetricTile label="Remaining" value={tasks.length - completed}
          onClick={() => setTaskFilter('remaining')} active={taskFilter === 'remaining'} />
        <MetricTile label={allDates ? 'Progress' : 'Daily Progress'} value={`${percent}%`}
          onClick={() => { progressBar.current?.scrollIntoView({ block: 'center' }); progressBar.current?.focus({ preventScroll: true }); }} />
      </MetricGrid>
      <Card className="space-y-4 p-3 sm:p-5">
        <FilterDropdown className="md:hidden" label="Status" value={taskFilter} onChange={setTaskFilter}
          options={[
            { value: 'all', label: 'All tasks' }, { value: 'completed', label: 'Completed' }, { value: 'remaining', label: 'Remaining' },
          ]} />
        <div ref={progressBar} role="progressbar" tabIndex={-1} aria-label={allDates ? 'Task progress' : 'Daily progress'}
          aria-valuenow={percent} aria-valuetext={`${completed} of ${tasks.length} tasks complete`}
          className="h-2 overflow-hidden rounded-full bg-bg-elevated focus:outline focus:outline-2 focus:outline-accent-primary">
          <div className="h-full rounded-full bg-accent-primary transition-all" style={{ width: `${percent}%` }} />
        </div>
        {!allDates && date >= today && (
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
        {visibleTasks.length === 0 ? (
          <p className="flex items-center justify-center gap-2 rounded-xl bg-bg-elevated p-8 text-sm text-text-secondary">
            <ListTodo size={18} /> {taskFilter !== 'all' ? 'No tasks match this filter.' : allDates ? 'No tasks yet.' : 'No tasks for this date.'}
          </p>
        ) : (
          <ul className="divide-y divide-border-subtle">
            {visibleTasks.map((task) => (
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
                    {allDates && <Badge tone="neutral">{formatDisplayDate(task.dueDate || task.date)}</Badge>}
                    {task.dueDate < task.date && <Badge tone="neutral" title={`Originally due ${formatDisplayDate(task.dueDate)}`}>Rolled over</Badge>}
                  </div>
                </div>
                <Button aria-label={`Edit ${task.title}`} title="Edit task" variant="ghost" size="sm" onClick={() => setEditingId(task.id)}><Pencil size={16} /></Button>
                <Button aria-label={`Delete ${task.title}`} variant="ghost" size="sm" onClick={() => deleteTodo(task.id)}><Trash2 size={15} /></Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {editing && <TodoEditor key={editing.id} item={editing} onClose={() => setEditingId(undefined)} />}
    </div>
  );
}
