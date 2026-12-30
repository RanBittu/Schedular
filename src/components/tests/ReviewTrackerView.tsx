import { QuickActions } from '@/components/ui/QuickActions';
import { openSearchSection, useSearchRequest } from '@/components/layout/searchNavigation';
import { TestEditor } from '@/components/ui/EntryEditors';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { FilterDropdown } from '@/components/ui/FilterDropdown';
import { FilterBar } from '@/components/ui/FilterBar';
import { useState } from 'react';
import { Check, ClipboardList, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { RequiredMark, Badge, Button, Card, Input } from '@/components/ui/Primitives';
import { SubjectSelect } from '@/components/ui/SubjectSelect';
import { subjectKey } from '@/services/subjectCategories';
import { formatDisplayDate } from '@/utils/dateUtils';
import { TestTrackerView } from './TestTrackerView';

export function ReviewTrackerView() {
  const { studentTests, subjectOptions, subjectStyle, workspaceLabels, useCase, today,
    addManualTest, toggleReviewComplete, deleteTest, hasAcademicTracking } = useScheduler();
  const [editingId, setEditingId] = useState<string>();
  const editing = studentTests.find((item) => item.id === editingId);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(subjectOptions[0] ?? '');
  const [date, setDate] = useState('');
  const [filter, setFilter] = useState('');
  const [status, setStatus] = useState('all');
  const [academic, setAcademic] = useState(false);
  const shown = studentTests.filter((item) => item.kind === 'review'
    && (!filter || !subjectOptions.includes(filter) || subjectKey(filter) === subjectKey(item.subject))
    && (status === 'all' || item.status === status));
  useSearchRequest('tests', (request) => {
    const academicRequest = request.kind === 'add' || request.kind === 'export' || request.kind === 'scorecard'
      || ((request.kind === 'record' || request.kind === 'section') && request.academic);
    if (academicRequest) {
      if (!hasAcademicTracking) return;
      setAcademic(true);
      // The academic tracker handles the requested record or action once mounted.
      return request.kind === 'scorecard';
    }
    if (academic) {
      setAcademic(false);
      return false;
    }
    if (request.kind === 'record') {
      setFilter('');
      setStatus('all');
      setEditingId(request.id);
    }
    if (request.kind === 'section') openSearchSection(request.id);
  });
  const categoryOptions = [{ value: '', label: `All ${workspaceLabels.categories.toLowerCase()}` },
    ...subjectOptions.map((value) => ({ value, label: value }))];
  const statusOptions = [
    { value: 'all', label: 'All statuses' }, { value: 'pending', label: 'Open' }, { value: 'graded', label: 'Complete' },
    { value: 'not_conducted', label: 'Cancelled' }, { value: 'missed', label: 'Missed' }, { value: 'holiday', label: 'Holiday' },
  ];
  const activeCategory = subjectOptions.includes(filter) ? filter : '';
  const work = useCase === 'work';
  const entryName = work ? 'deadline or review' : 'milestone';

  if (academic && hasAcademicTracking) return <div className="space-y-4">
    <Button variant="outline" onClick={() => setAcademic(false)}>Back to {workspaceLabels.tracker}</Button>
    <TestTrackerView />
  </div>;

  return <section className="space-y-4">
    <div className="flex items-center justify-between gap-2">
      <div><h1 className="text-2xl font-extrabold sm:text-3xl">{workspaceLabels.tracker}</h1>
        <p className="mt-1 text-sm text-text-secondary">Set due dates and track what’s finished.</p></div>
      {hasAcademicTracking && <QuickActions>
        <Button variant="outline" onClick={() => setAcademic(true)}>Academic scorecard</Button>
      </QuickActions>}
    </div>
    <Card id="review-add" tabIndex={-1} className="space-y-4 p-4 sm:p-5">
      <SectionHeading title={work ? 'Add a deadline or review' : 'Add a milestone'} icon={Plus} />
      <form className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] xl:items-end" onSubmit={(event) => {
        event.preventDefault();
        if (!title.trim()) return;
        addManualTest({ title, kind: 'review', subject: category, date: date || today, marksObtained: null, maxMarks: null, notes: '' });
        setTitle('');
      }}>
        <label className="block min-w-0 text-xs font-bold">Title<RequiredMark />
          <Input className="mt-1" maxLength={200} required placeholder={`Add a ${entryName}`} value={title} onChange={(event) => setTitle(event.target.value)} />
        </label>
        <div className="min-w-0">
          <p className="mb-1 text-xs font-bold">{workspaceLabels.category}</p>
          <SubjectSelect value={category} onChange={setCategory} />
        </div>
        <label className="block min-w-0 text-xs font-bold">Due date<RequiredMark />
          <Input className="mt-1" type="date" required value={date || today} onChange={(event) => setDate(event.target.value)} />
        </label>
        <Button type="submit" disabled={!title.trim()}><Plus size={16} /> Add</Button>
      </form>
    </Card>
    <FilterBar>
      <FilterDropdown className="flex-[1_1_10rem]" label={workspaceLabels.category} value={activeCategory}
        options={categoryOptions} onChange={setFilter} />
      <FilterDropdown className="flex-[1_1_10rem]" label="Status" value={status} options={statusOptions} onChange={setStatus} />
    </FilterBar>
    <Card className="space-y-3 p-4 sm:p-5">
      <SectionHeading title={workspaceLabels.tracker} icon={ClipboardList}
        detail={`${shown.length} ${shown.length === 1 ? 'entry' : 'entries'} shown`} />
      {!shown.length && <p className="flex items-center gap-2 rounded-xl bg-bg-elevated p-4 text-sm text-text-secondary"><ClipboardList size={17} /> No entries match these filters.</p>}
      <ul className="divide-y divide-border-subtle">
        {shown.map((item) => {
          const done = item.status === 'graded';
          return <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <div className="min-w-0 flex-1 basis-32">
              <p className="break-words text-sm font-bold">{item.title}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-text-secondary">
                <span className="size-2 rounded-full" style={{ backgroundColor: subjectStyle(item.subject).dot }} />
                {item.subject || 'Uncategorized'} · {formatDisplayDate(item.date)}
              </p>
              {item.notes && <p className="mt-1 whitespace-pre-wrap break-words text-xs text-text-secondary">{item.notes}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <Badge tone={done ? 'sage' : item.date < today ? 'terracotta' : 'neutral'}>
                {done ? 'Complete' : item.status === 'not_conducted' ? 'Cancelled' : item.status === 'holiday' ? 'Holiday' : item.status === 'missed' ? 'Missed' : item.date < today ? 'Overdue' : 'Open'}
              </Badge>
              {item.priority && <Badge tone={item.priority === 'High' ? 'terracotta' : 'neutral'}>{item.priority}</Badge>}
              <Button size="sm" variant="ghost" aria-label={`Edit ${item.title}`} onClick={() => setEditingId(item.id)}><Pencil size={16} /> Edit</Button>
              {item.marksObtained === null && <Button size="sm" variant="ghost" aria-label={`${done ? 'Reopen' : 'Complete'} ${item.title}`} onClick={() => toggleReviewComplete(item.id)}>
                {done ? <RotateCcw size={16} /> : <Check size={16} />}
              </Button>}
              <Button size="sm" variant="ghost" aria-label={`Delete ${item.title}`} onClick={() => deleteTest(item.id)}><Trash2 size={16} /></Button>
            </div>
          </li>;
        })}
      </ul>
    </Card>
    {editing && <TestEditor key={editing.id} item={editing} onClose={() => setEditingId(undefined)} />}
  </section>;
}
