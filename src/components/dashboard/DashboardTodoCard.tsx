import { useState } from 'react';
import { ListTodo, Plus } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { Button, Card, Input } from '@/components/ui/Primitives';
import { plainText } from '@/utils/plainText';

export function DashboardTodoCard() {
  const { activeStudent, db, today, toggleTodo, addTodo, setActiveView } = useScheduler();
  const [title, setTitle] = useState('');
  const tasks = (db.todos ?? []).filter((task) => task.studentId === activeStudent.id &&
    (task.date === today || (!task.completed && task.date < today)));
  const completed = tasks.filter((task) => task.completed).length;

  return <Card className="space-y-3 p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="flex items-center gap-2 font-bold"><ListTodo size={18} /> To-do List</h2>
        <p className="text-sm text-text-secondary">{tasks.length ? `${completed} of ${tasks.length} complete` : 'No tasks due today.'}</p>
      </div>
      <Button variant="outline" size="sm" onClick={() => setActiveView('todos')}>View all</Button>
    </div>
    <form className="flex gap-2" onSubmit={(event) => {
      event.preventDefault();
      if (!plainText(title)) return;
      addTodo({ title, subject: '', priority: 'Medium', dueDate: today });
      setTitle('');
    }}>
      <Input className="min-w-0" aria-label="New task title" placeholder="Add a task for today" required maxLength={200} value={title}
        onChange={(event) => setTitle(event.target.value)} />
      <Button type="submit" disabled={!plainText(title)} className="shrink-0"><Plus size={16} /> Add task</Button>
    </form>
    {tasks.length > 0 && <ul className="max-h-64 divide-y divide-border-subtle overflow-y-auto rounded-xl bg-bg-elevated px-3">
      {tasks.map((task) => <li key={task.id}>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 py-2 text-sm">
          <input type="checkbox" checked={task.completed} onChange={() => toggleTodo(task.id)} className="size-4 shrink-0 accent-accent-primary" />
          <span className={`min-w-0 break-words ${task.completed ? 'text-text-secondary line-through' : 'font-semibold'}`}>{task.title}</span>
          {task.date < today && <span className="ml-auto text-xs text-danger-text">Overdue</span>}
        </label>
      </li>)}
    </ul>}
  </Card>;
}
