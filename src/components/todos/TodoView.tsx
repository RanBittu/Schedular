import { resolveTodo, visibleTodos } from '@/services/recurringTodos';
import { openSearchSection, useSearchRequest } from '@/components/layout/searchNavigation';
import { TodoEditor } from '@/components/ui/EntryEditors';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { FilterDropdown } from '@/components/ui/FilterDropdown';
import { MetricGrid, MetricTile } from '@/components/ui/MetricGrid';
import { useRef, useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, CircleGauge, Clock, ListTodo, Pencil, Trash2, CalendarArrowDown } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { Badge, Button, Card, Input } from '@/components/ui/Primitives';
import { formatDisplayDate, shiftIsoDate } from '@/utils/dateUtils';
import type { TodoPriority } from '@/types/scheduler';
import { TodoAddForm } from './TodoAddForm';
import './todoList.css';

const PRIORITY: Record<TodoPriority, 'terracotta' | 'bronze' | 'neutral'> = {
  High: 'terracotta', Medium: 'bronze', Low: 'neutral',
};

export function TodoView() {
  const { activeStudent, db, today, toggleTodo, deleteTodo, moveTodos, subjectStyle, workspaceLabels } = useScheduler();
  const [taskFilter, setTaskFilter] = useState<'all' | 'completed' | 'remaining'>('all');
  const [editingId, setEditingId] = useState<string>();
  const progressBar = useRef<HTMLDivElement>(null);
  const [pickedDate, setPickedDate] = useState('');
  const date = pickedDate || today;
  const tasks = visibleTodos(db.todos ?? [], date, today)
    .filter((todo) => todo.studentId === activeStudent.id && todo.date === date)
    .sort((a, b) => (a.dueDate || a.date).localeCompare(b.dueDate || b.date));
  const editing = editingId ? resolveTodo(db.todos ?? [], editingId, activeStudent.id, today) : undefined;
  const visibleTasks = taskFilter === 'all' ? tasks : tasks.filter(({ completed }) => completed === (taskFilter === 'completed'));
  const movable = visibleTasks.filter(({ completed }) => !completed);
  const completed = tasks.filter((todo) => todo.completed).length;
  const percent = tasks.length ? Math.round(completed / tasks.length * 100) : 0;
  useSearchRequest('todos', (request) => {
    if (request.kind === 'section') openSearchSection(request.id);
    if (request.kind === 'add') {
      if (date < today) setPickedDate(today);
      openSearchSection('todo-add');
    }
    if (request.kind === 'record') {
      const task = resolveTodo(db.todos ?? [], request.id, activeStudent.id, today);
      if (!task) return;
      setPickedDate(task.date);
      setTaskFilter('all');
      setEditingId(task.id);
    }
  });
  const moveDate = (offset: number) => setPickedDate(shiftIsoDate(date, offset));

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">{workspaceLabels.todos}</h1>
          <p className="mt-1 text-sm text-text-secondary">{formatDisplayDate(date)}</p>
        </div>
        <div role="group" aria-label="Task date navigation"
          className="grid w-full min-w-0 grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-1.5 md:flex md:w-auto md:flex-wrap md:gap-2">
          <Button aria-label="Previous day" size="sm" variant="outline" onClick={() => moveDate(-1)}><ChevronLeft size={16} /></Button>
          <Input aria-label="Task date" type="date" value={date} className="px-2 md:w-auto md:px-3.5" onChange={(event) => setPickedDate(event.target.value)} />
          <Button aria-label="Next day" size="sm" variant="outline" onClick={() => moveDate(1)}><ChevronRight size={16} /></Button>
          <Button size="sm" variant="outline" onClick={() => setPickedDate('')}>Today</Button>
        </div>
      </header>
      <MetricGrid>
        <MetricTile label="Tasks" value={tasks.length} icon={ListTodo} />
        <MetricTile label="Completed" value={completed} icon={CheckCircle2} tone="success" />
        <MetricTile label="Remaining" value={tasks.length - completed} icon={Clock} tone="attention" />
        <MetricTile label="Daily Progress" value={`${percent}%`} icon={CircleGauge}
          onClick={() => { progressBar.current?.scrollIntoView({ block: 'center' }); progressBar.current?.focus({ preventScroll: true }); }} />
      </MetricGrid>
      <Card id="todo-add" tabIndex={-1} className="todo-list space-y-4 p-4 sm:p-5">
        <SectionHeading title="Task list" icon={ListTodo} detail={`${completed} of ${tasks.length} completed`} />
        <div ref={progressBar} role="progressbar" tabIndex={-1} aria-label="Daily progress"
          aria-valuenow={percent} aria-valuetext={`${completed} of ${tasks.length} tasks complete`}
          className="h-2 overflow-hidden rounded-full bg-bg-elevated focus:outline focus:outline-2 focus:outline-accent-primary">
          <div className="h-full rounded-full bg-accent-primary transition-all" style={{ width: `${percent}%` }} />
        </div>
        {date >= today && <TodoAddForm key={activeStudent.id} date={date} />}
        <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
          <FilterDropdown className="w-36" label="Status" value={taskFilter} onChange={setTaskFilter}
            options={[
              { value: 'all', label: 'All tasks' }, { value: 'completed', label: 'Completed' }, { value: 'remaining', label: 'Remaining' },
            ]} />
          {movable.length > 1 && <Button type="button" size="sm" variant="outline" className="max-w-full rounded-xl text-left"
            onClick={() => moveTodos(movable.map(({ id }) => id))}>
            <CalendarArrowDown size={16} className="shrink-0" aria-hidden="true" />
            Move {movable.length} tasks +1 day
          </Button>}
        </div>
        {visibleTasks.length === 0 ? (
          <p className="flex flex-wrap items-center justify-center gap-2 rounded-xl bg-bg-elevated p-5 text-sm text-text-secondary">
            <ListTodo size={18} /> {taskFilter !== 'all' ? 'No tasks match this filter.' : 'No tasks for this date.'}
            {taskFilter !== 'all' && <Button type="button" size="sm" variant="outline" onClick={() => setTaskFilter('all')}>Clear filter</Button>}
          </p>
        ) : (
          <ul className="divide-y divide-border-subtle">
            {visibleTasks.map((task) => (
              <li key={task.id} className="todo-list-row grid items-center">
                <label className="todo-row-check grid size-11 cursor-pointer place-items-center self-start rounded-xl hover:bg-bg-elevated">
                  <input type="checkbox" aria-label={`Complete ${task.title}`} checked={task.completed} onChange={() => toggleTodo(task.id)} className="size-5 accent-accent-primary" />
                </label>
                <div className="todo-row-details min-w-0">
                  <p className={`break-words text-sm font-semibold leading-5 ${task.completed ? 'text-text-secondary line-through decoration-1' : ''}`}>
                    {task.title}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <Badge className="max-w-full">
                      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: subjectStyle(task.subject).dot }} />
                      <span className="min-w-0 break-words">{task.subject || 'Uncategorized'}</span>
                    </Badge>
                    <Badge tone={PRIORITY[task.priority]}>{task.priority}</Badge>
                    {task.seriesId && <Badge>{task.id.endsWith(':' + task.date)
                      ? 'Repeats' : `Repeat from ${formatDisplayDate(task.id.slice(-10))}`}</Badge>}
                    {task.dueDate < task.date && <Badge tone="neutral" title={`Originally due ${formatDisplayDate(task.dueDate)}`}>Rolled over</Badge>}
                  </div>
                </div>
                <div className="todo-row-actions flex flex-wrap justify-end gap-x-0.5">
                  {!task.completed && <Button aria-label={`Move to tomorrow: ${task.title} (+1 day)`} title="Move to tomorrow (+1 day)"
                    variant="ghost" size="sm" className="rounded-xl px-2.5" onClick={() => moveTodos([task.id])}>
                    <CalendarArrowDown size={16} aria-hidden="true" /> +1 day
                  </Button>}
                  <Button aria-label={`Edit ${task.title}`} title="Edit task" variant="ghost" size="sm" className="rounded-xl px-2.5"
                    onClick={() => setEditingId(task.id)}><Pencil size={16} aria-hidden="true" /></Button>
                  <Button aria-label={`Delete ${task.title}`} title="Delete task" variant="ghost" size="sm"
                    className="rounded-xl px-2.5 hover:bg-danger-bg hover:text-danger-text" onClick={() => deleteTodo(task.id)}>
                    <Trash2 size={16} aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {editing && <TodoEditor key={editing.id} item={editing} onClose={() => setEditingId(undefined)} />}
    </div>
  );
}
