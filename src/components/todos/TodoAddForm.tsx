import { useId, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button, Input, RequiredMark, Select } from '@/components/ui/Primitives';
import { SubjectSelect } from '@/components/ui/SubjectSelect';
import { useScheduler } from '@/store/SchedulerContext';
import type { TodoPriority } from '@/types/scheduler';
import { plainText } from '@/utils/plainText';

export function TodoAddForm({ date, dashboard = false }: { date: string; dashboard?: boolean }) {
  const { addTodo, useCase, workspaceLabels } = useScheduler();
  const subjectId = useId();
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [priority, setPriority] = useState<TodoPriority | ''>('');
  const valid = Boolean(plainText(title) && plainText(subject) && priority);
  const placeholder = dashboard ? 'Add a task for today' : useCase === 'study' ? 'Add a task or revision topic' : 'Add a task';

  return <form className={`grid items-end gap-2 ${dashboard
    ? 'sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]'
    : 'sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_9rem_7rem_auto]'}`} onSubmit={(event) => {
    event.preventDefault();
    if (!valid || !priority) return;
    addTodo({ title, subject, priority, dueDate: date });
    setTitle('');
  }}>
    <label className={`block min-w-0 text-sm font-semibold ${dashboard ? 'sm:col-span-3' : ''}`}>Task title<RequiredMark />
      <Input className="mt-1" required placeholder={placeholder} value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} />
    </label>
    <div className="min-w-0">
      <label htmlFor={subjectId} className="mb-1 block text-sm font-semibold">{workspaceLabels.category}<RequiredMark /></label>
      <SubjectSelect id={subjectId} required value={subject} onChange={setSubject} />
    </div>
    <label className="block min-w-0 text-sm font-semibold">Priority<RequiredMark />
      <Select className="mt-1" required value={priority} onChange={(event) => setPriority(event.target.value as TodoPriority | '')}>
        <option value="" disabled>Choose priority</option>
        {(['High', 'Medium', 'Low'] as const).map((item) => <option key={item}>{item}</option>)}
      </Select>
    </label>
    <Button type="submit" disabled={!valid}><Plus size={16} />{dashboard ? 'Add task' : 'Add'}</Button>
  </form>;
}
