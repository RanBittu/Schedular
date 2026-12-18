import { visibleTodos } from '@/services/recurringTodos';
import { ArrowUpRight, ListTodo } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { TodoAddForm } from '@/components/todos/TodoAddForm';
import { Card } from '@/components/ui/Primitives';
import { HeaderActionButton } from '@/components/ui/HeaderActionButton';

export function DashboardTodoCard() {
  const { activeStudent, db, today, toggleTodo, setActiveView } = useScheduler();
  const tasks = visibleTodos(db.todos ?? [], today, today).filter((task) => task.studentId === activeStudent.id &&
    (task.date === today || (!task.seriesId && !task.completed && task.date < today)));
  const completed = tasks.filter((task) => task.completed).length;

  return <Card className="space-y-3 p-4 sm:p-5">
    <header className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 font-bold"><ListTodo size={18} /> To-do List</h2>
        <p className="text-sm text-text-secondary">{tasks.length ? `${completed} of ${tasks.length} complete` : 'No tasks due today.'}</p>
      </div>
      <HeaderActionButton icon={ArrowUpRight} label="View all" onClick={() => setActiveView('todos')} />
    </header>
    <TodoAddForm date={today} dashboard />
    {tasks.length > 0 && <ul className="max-h-64 divide-y divide-border-subtle overflow-y-auto rounded-xl bg-bg-elevated px-3">
      {tasks.map((task) => <li key={task.id}>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 py-2 text-sm">
          <input type="checkbox" checked={task.completed} onChange={() => toggleTodo(task.id)} className="size-4 shrink-0 accent-accent-primary" />
          <span className={`min-w-0 break-words ${task.completed ? 'text-text-secondary line-through' : 'font-semibold'}`}>{task.title}</span>
          {!task.completed && (task.date < today || task.dueDate < today) && <span className="ml-auto text-xs text-danger-text">Overdue</span>}
        </label>
      </li>)}
    </ul>}
  </Card>;
}
