import { useId, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button, Input, RequiredMark, Select } from '@/components/ui/Primitives';
import { SubjectSelect } from '@/components/ui/SubjectSelect';
import { useScheduler } from '@/store/SchedulerContext';
import type { TodoPriority, TodoRecurrence } from '@/types/scheduler';
import { RecurrenceFields } from './RecurrenceFields';
import { validRecurrence } from '@/services/recurringTodos';
import { isIsoCalendarDate } from '@/utils/dateUtils';
import { cn } from '@/utils/cn';
import { plainText } from '@/utils/plainText';

export function TodoAddForm({ date, dashboard = false, onAdded }: { date: string; dashboard?: boolean; onAdded?: () => void }) {
  const taskList = !dashboard && !onAdded;
  const { addTodo, useCase, workspaceLabels } = useScheduler();
  const subjectId = useId();
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [priority, setPriority] = useState<TodoPriority | ''>('');
  const [recurrence, setRecurrence] = useState<TodoRecurrence>();
  const [pickedDate, setPickedDate] = useState(date);
  const dueDate = onAdded ? pickedDate : date;
  const valid = Boolean(plainText(title) && plainText(subject) && priority && validRecurrence(recurrence) && isIsoCalendarDate(dueDate));
  const placeholder = dashboard ? 'Add a task for today' : useCase === 'study' ? 'Add a task or revision topic' : 'Add a task';

  return <form className={cn('grid items-end gap-2', onAdded && 'sm:grid-cols-2',
    dashboard && 'sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]',
    taskList && 'todo-task-form rounded-2xl border border-border-subtle bg-bg-elevated/40 p-3')}
    data-custom-repeat={taskList && recurrence?.kind === 'custom' ? 'true' : undefined} onSubmit={(event) => {
    event.preventDefault();
    if (!valid || !priority) return;
    addTodo({ title, subject, priority, dueDate, recurrence });
    setRecurrence(undefined);
    onAdded?.();
    setTitle('');
  }}>
    <label className={cn('block min-w-0 text-sm font-semibold', onAdded && 'sm:col-span-2', dashboard && 'sm:col-span-3', taskList && 'todo-task-title')}>Task title<RequiredMark />
      <Input className="mt-1" required placeholder={placeholder} value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} />
    </label>
    <div className={cn('min-w-0', taskList && 'todo-task-subject')}>
      <label htmlFor={subjectId} className="mb-1 block text-sm font-semibold">{workspaceLabels.category}<RequiredMark /></label>
      <SubjectSelect id={subjectId} required value={subject} onChange={setSubject} placeholder={taskList ? 'Select' : undefined} />
    </div>
    <label className={cn('block min-w-0 text-sm font-semibold', taskList && 'todo-task-priority')}>Priority<RequiredMark />
      <Select className={cn('mt-1', taskList && 'px-2.5')} required value={priority} onChange={(event) => setPriority(event.target.value as TodoPriority | '')}>
        <option value="" disabled>{taskList ? 'Select' : 'Choose priority'}</option>
        {(['High', 'Medium', 'Low'] as const).map((item) => <option key={item}>{item}</option>)}
      </Select>
    </label>
    {onAdded && <label className="block text-sm font-semibold">Date<RequiredMark />
      <Input className="mt-1" type="date" min={date} required value={pickedDate} onChange={(event) => setPickedDate(event.target.value)} />
    </label>}
    {!dashboard && <RecurrenceFields value={recurrence} onChange={setRecurrence} shortLabels={taskList} className={taskList ? 'todo-task-repeat' : undefined} />}
    <Button className={cn(onAdded && 'sm:col-span-2 sm:justify-self-end', taskList && 'todo-task-submit rounded-xl px-3.5')} type="submit" disabled={!valid}><Plus size={16} aria-hidden="true" />{dashboard || taskList ? 'Add task' : 'Add'}</Button>
  </form>;
}
