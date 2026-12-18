import { RecurrenceFields } from '@/components/todos/RecurrenceFields';
import { RevisionTestLink } from '@/components/syllabus/RevisionTestLink';
import { SyllabusTestLinks } from '@/components/syllabus/SyllabusTestLinks';
import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { useScheduler } from '@/store/SchedulerContext';
import type { StudyDayItem, TestRecord, TodoItem, TodoPriority, TodoRecurrence } from '@/types/scheduler';
import { calculateTestGrade } from '@/utils/gradeUtils';
import { RequiredMark, Badge, Button, Input, Modal, Select } from './Primitives';
import { SubjectSelect } from './SubjectSelect';

const priorities: TodoPriority[] = ['Low', 'Medium', 'High'];
const sessionStatuses = { pending: 'Pending', completed: 'Complete', incomplete: 'Incomplete', holiday: 'Holiday' };
const testStatuses = { pending: 'Pending', graded: 'Graded', not_conducted: 'Not conducted', missed: 'Missed', holiday: 'Holiday' };
const reviewStatuses = { pending: 'Open', graded: 'Complete', not_conducted: 'Cancelled', missed: 'Missed', holiday: 'Holiday' };

function EditEntry({ title, name, subject, date, subjectRequired, onClose, onSave, children }: {
  title: string; name: string; subject: string; date: string; onClose: () => void;
  subjectRequired?: boolean;
  onSave: (fields: { name: string; subject: string; date: string }) => boolean; children: ReactNode;
}) {
  const { workspaceLabels } = useScheduler();
  const subjectId = useId();
  const [fields, setFields] = useState({ name, subject, date });
  const [error, setError] = useState(false);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (onSave(fields)) onClose();
    else setError(true);
  };
  return <Modal open title={title} onClose={onClose}>
    <form className="space-y-3" onSubmit={submit}>
      <label className="block text-sm font-semibold">Title<RequiredMark />
        <Input required maxLength={200} className="mt-1" value={fields.name} onChange={(event) => setFields({ ...fields, name: event.target.value })} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label htmlFor={subjectId} className="mb-1 block text-sm font-semibold">{workspaceLabels.category}{subjectRequired && <RequiredMark />}</label>
          <SubjectSelect id={subjectId} required={subjectRequired} value={fields.subject} extraSubjects={[subject].filter(Boolean)} onChange={(value) => setFields({ ...fields, subject: value })} />
        </div>
        <label className="block text-sm font-semibold">Date<RequiredMark />
          <Input required type="date" className="mt-1" value={fields.date} onChange={(event) => setFields({ ...fields, date: event.target.value })} />
        </label>
      </div>
      {children}
      {error && <p role="alert" className="text-sm text-danger-text">{subjectRequired
        ? 'Enter a title, subject or category, date, and priority.' : 'Check the title, date and any score values.'}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit">Save changes</Button>
      </div>
    </form>
  </Modal>;
}

function Notes({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <label className="block text-sm font-semibold">Notes
    <textarea value={value} maxLength={2000} onChange={(event) => onChange(event.target.value)}
      className="mt-1 block min-h-24 w-full rounded-xl border border-border-subtle bg-bg-main p-3 text-text-primary" />
  </label>;
}

export function TodoEditor({ item, onClose }: { item: TodoItem; onClose: () => void }) {
  const { updateTodo, db } = useScheduler();
  const series = db.todos?.find(({ id }) => id === item.seriesId);
  const [recurrence, setRecurrence] = useState<TodoRecurrence | undefined>(series?.recurrence);
  const [priority, setPriority] = useState(item.priority);
  return <EditEntry title="Edit task" name={item.title} subject={item.subject} subjectRequired date={item.dueDate || item.date} onClose={onClose}
    onSave={({ name, subject, date }) => updateTodo(item.id, { title: name, subject, dueDate: date, priority, recurrence })}>
    <label className="block text-sm font-semibold">Priority<RequiredMark />
      <Select className="mt-1" required value={priority} onChange={(event) => setPriority(event.target.value as TodoPriority)}>
        {priorities.map((value) => <option key={value}>{value}</option>)}
      </Select>
    </label>
    <RecurrenceFields value={recurrence} onChange={setRecurrence} />
    {series && <p className="text-xs text-text-secondary">
      Title, category, priority and repeat rule apply to future occurrences. The date applies to this task. Choose “Does not repeat” to end the series.
    </p>}
  </EditEntry>;
}

export function SessionEditor({ item, onClose }: { item: StudyDayItem; onClose: () => void }) {
  const { updateStudyDay, workspaceLabels } = useScheduler();
  const [notes, setNotes] = useState(item.notes ?? '');
  const [status, setStatus] = useState(item.status);
  const [isTest, setIsTest] = useState(item.isTest);
  return <EditEntry title="Edit session" name={item.topic} subject={item.subject} date={item.date} onClose={onClose}
    onSave={({ name, subject, date }) => updateStudyDay(item.id, { topic: name, subject, date, status, isTest, notes })}>
    {item.timetable && <p className="text-sm text-text-secondary">Changes apply to this occurrence of the weekly timetable.</p>}
    <label className="block text-sm font-semibold">Status
      <Select aria-label="Status" className="mt-1" value={status} onChange={(event) => setStatus(event.target.value as StudyDayItem['status'])}>
        {Object.entries(sessionStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </Select>
    </label>
    <label className="flex items-center gap-2 text-sm font-semibold">
      <input type="checkbox" className="accent-accent-primary" checked={isTest} onChange={(event) => setIsTest(event.target.checked)} />
      Track as {workspaceLabels.review.toLowerCase()}
    </label>
    <Notes value={notes} onChange={setNotes} />
  </EditEntry>;
}

export function TestEditor({ item, onClose, enterScore = false }: {
  item: TestRecord; onClose: () => void; enterScore?: boolean;
}) {
  const { updateTest } = useScheduler();
  const [chapterIds, setChapterIds] = useState(item.syllabusChapterIds ?? []);
  const [revisionPlanId, setRevisionPlanId] = useState(item.revisionPlanId ?? '');
  const [notes, setNotes] = useState(item.notes ?? '');
  const [status, setStatus] = useState(enterScore && item.status === 'pending' ? 'graded' : item.status);
  const [priority, setPriority] = useState<TodoPriority>(item.priority ?? 'Medium');
  const [marks, setMarks] = useState(item.marksObtained ?? '');
  const [max, setMax] = useState(String(item.maxMarks ?? 50));
  const review = item.kind === 'review';
  const grade = marks !== '' && max !== '' && Number(marks) >= 0 && Number(max) > 0 && Number(marks) <= Number(max)
    ? calculateTestGrade(Number(marks), Number(max)) : undefined;
  return <EditEntry title={review ? 'Edit deadline or review' : 'Edit test'} name={item.title} subject={item.subject} date={item.date} onClose={onClose}
    onSave={({ name, subject, date }) => updateTest(item.id, {
      title: name, subject, date, notes, status, priority: review ? priority : undefined,
      syllabusChapterIds: review ? undefined : chapterIds,
      revisionPlanId: review ? undefined : revisionPlanId,
      marksObtained: marks === '' ? null : Number(marks), maxMarks: max === '' ? null : Number(max),
    })}>
    <label className="block text-sm font-semibold">Status
      <Select aria-label="Status" className="mt-1" value={status} onChange={(event) => setStatus(event.target.value as TestRecord['status'])}>
        {Object.entries(review ? reviewStatuses : testStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </Select>
    </label>
    {review && <label className="block text-sm font-semibold">Priority
      <Select aria-label="Priority" className="mt-1" value={priority} onChange={(event) => setPriority(event.target.value as TodoPriority)}>
        {priorities.map((value) => <option key={value}>{value}</option>)}
      </Select>
    </label>}
    {!review && <>
      <SyllabusTestLinks value={chapterIds} onChange={setChapterIds} />
      <RevisionTestLink value={revisionPlanId} onChange={setRevisionPlanId} />
    </>}
    {!review && status === 'graded' && <div className="grid grid-cols-2 gap-3">
      <label className="block text-sm font-semibold">Marks obtained<RequiredMark />
        <Input required type="number" min={0} max={max || undefined} step="any" value={marks} onChange={(event) => setMarks(event.target.value)} />
      </label>
      <label className="block text-sm font-semibold">Maximum marks<RequiredMark />
        <Input required type="number" min={0.01} step="any" value={max} onChange={(event) => setMax(event.target.value)} />
      </label>
      {grade && <div className="col-span-2 flex items-center justify-between rounded-xl bg-bg-elevated p-2 text-sm">
        <span>Score preview</span><Badge tone={grade.tone}>{grade.percentage}% · {grade.letter}</Badge>
      </div>}
    </div>}
    <Notes value={notes} onChange={setNotes} />
  </EditEntry>;
}
