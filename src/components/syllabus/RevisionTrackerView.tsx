import { useState } from 'react';
import { Archive, ArchiveRestore, CalendarPlus, Check, ClipboardCheck, Copy, Download, Link2, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { Badge, Button, Card, Modal, Select } from '@/components/ui/Primitives';
import { formatElapsed } from '@/services/focusTime';
import { confidenceLabels, revisionDays, revisionFocusSeconds, revisionReadiness, revisionRounds, revisionSchedule,
  revisionStart, revisionStatus, revisionTree, revisionUnits } from '@/services/revision';
import { useScheduler } from '@/store/SchedulerContext';
import type { RevisionConfidence, RevisionItem, RevisionRound } from '@/types/revision';
import type { ExportFormat } from '@/utils/timetableExport';
import { RevisionPlanEditor } from './RevisionPlanEditor';
import { TrackerAction } from './TrackerAction';
import './revision.css';

const dateFormatter = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
const dateLabel = (iso: string) => dateFormatter.format(new Date(iso + 'T00:00:00Z'));
const statuses = ['All', 'Unrevised', 'In Progress', 'Needs Review', 'Completed'] as const;

function RevisionControls({ title, units, readOnly, onRound, onConfidence }: {
  title: string; units: RevisionItem[]; readOnly: boolean;
  onRound: (round: RevisionRound, value: boolean) => void;
  onConfidence: (confidence: RevisionConfidence | undefined) => void;
}) {
  const confidence = units.every((item) => item.confidence === units[0]?.confidence) ? units[0]?.confidence : 'mixed';
  return <div className="revision-row-controls">
    <div role="group" aria-label={title + ' revision rounds'} className="flex gap-1.5">
      {revisionRounds.map(({ key, label }, index) => {
        const completed = units.filter((item) => item[key]).length;
        const pressed = completed === units.length;
        const partial = completed > 0 && !pressed;
        return <button key={key} type="button" className="revision-round" title={label}
          aria-label={`${title} R${index + 1}: ${label}`} aria-pressed={partial ? 'mixed' : pressed}
          disabled={readOnly} onClick={() => onRound(key, !pressed)}>{pressed && <Check size={12} aria-hidden="true" />}R{index + 1}</button>;
      })}
    </div>
    <Select className="revision-confidence" aria-label={title + ' confidence'} value={confidence ?? ''} disabled={readOnly}
      onChange={(event) => onConfidence(event.target.value ? event.target.value as RevisionConfidence : undefined)}>
      <option value="">Set confidence</option>
      {confidence === 'mixed' && <option value="mixed" disabled>Mixed confidence</option>}
      {Object.entries(confidenceLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </Select>
  </div>;
}

export function NewRevisionPlanButton({ className = '', onClick }: { className?: string; onClick: () => void }) {
  return <Button type="button" className={`revision-new-plan ${className}`} aria-label="New Revision Plan" onClick={onClick}>
    <Plus size={17} aria-hidden="true" />
    <span className="revision-new-plan-label">New Revision Plan</span>
  </Button>;
}

export function RevisionTrackerView({ newPlanOpen, onNewPlanOpenChange }: {
  newPlanOpen: boolean;
  onNewPlanOpenChange: (open: boolean) => void;
}) {
  const { revisionPlans, revisionItems, activeStudent, studentFocusSessions, studentTests, today, plannerModes, isViewAvailable,
    saveRevisionPlan, patchRevisionItems, archiveRevisionPlan, deleteRevisionPlan, linkRevisionTest, distributeRevision } = useScheduler();
  const [activeId, setActiveId] = useState('');
  const [subject, setSubject] = useState('');
  const [status, setStatus] = useState<typeof statuses[number]>('All');
  const [portion, setPortion] = useState('all');
  const [planDialog, setDialog] = useState<'edit' | 'import' | 'delete' | 'export' | 'link' | 'schedule'>();
  const dialog = newPlanOpen ? 'new' : planDialog;
  const [testId, setTestId] = useState('');
  const [exporting, setExporting] = useState<ExportFormat>();
  const [message, setMessage] = useState('');
  const [exportError, setExportError] = useState('');
  const plan = revisionPlans.find(({ id }) => id === activeId)
    ?? revisionPlans.find(({ archived }) => !archived) ?? revisionPlans[0];
  const items = revisionItems.filter(({ planId }) => planId === plan?.id);
  const groups = revisionTree(items).flatMap(({ subject, chapters }) => {
    const included = chapters.filter(({ chapter, topics }) => chapter.selected || topics.some(({ selected }) => selected));
    return included.length ? [{ subject, chapters: included }] : [];
  });
  const visible = groups.filter((group) => !subject || group.subject === subject).flatMap((group) => {
    const chapters = group.chapters.flatMap(({ chapter, topics }) => {
      const units = revisionUnits([chapter, ...topics]);
      const selective = topics.length > 0 && topics.some((topic) => !topic.selected);
      if (portion !== 'all' && selective !== (portion === 'selective')) return [];
      const matching = units.filter((item) => status === 'All' || revisionStatus(item) === status);
      return matching.length ? [{ chapter, units, matching }] : [];
    });
    return chapters.length ? [{ ...group, chapters }] : [];
  });
  const close = () => {
    if (newPlanOpen) onNewPlanOpenChange(false);
    else setDialog(undefined);
  };
  const selectPlan = (id: string) => {
    setActiveId(id);
    setSubject('');
    setStatus('All');
    setPortion('all');
    setMessage('');
  };
  const completeSave = (id: string) => { selectPlan(id); close(); };
  const duplicate = () => {
    if (!plan) return;
    const id = crypto.randomUUID();
    const ids = new Map(items.map((item) => [item.id, crypto.randomUUID()]));
    const copies = items.map(({ r1: _r1, r2: _r2, r3: _r3, confidence: _confidence, targetDate: _targetDate, ...item }) => ({
      ...item, planId: id, id: ids.get(item.id)!, parentId: item.parentId ? ids.get(item.parentId) : undefined,
    }));
    saveRevisionPlan({ ...plan, id, archived: false, name: plan.name.slice(0, 113) + ' (copy)' }, copies);
    selectPlan(id);
    setMessage('Plan copied. Dates and portions are ready to edit.');
  };

  const download = async (format: ExportFormat) => {
    if (!plan) return;
    setExporting(format);
    setExportError('');
    try {
      const { downloadChecklist } = await import('@/utils/timetableExport');
      const proposed = new Map(revisionSchedule(plan, items, today).map(({ chapter, date }) => [chapter.id, date]));
      await downloadChecklist(format, {
        title: plan.name,
        filename: 'scheduler-revision-' + today,
        metadata: [activeStudent.name, plan.category + ' · ' + (plan.scope === 'full' ? 'Full Syllabus' : 'Selective Portion'),
          dateLabel(plan.startDate) + ' – ' + dateLabel(plan.endDate), `${revisionReadiness(items)}% of rounds complete`,
          'Suggested dates cover remaining chapters and respect subject exam dates.'],
        columnWeights: [1.4, 2, 2, .55, .55, .55, 1.1, 1, .85, 1.05, 1.05],
        columns: ['Subject', 'Chapter', 'Subtopic', 'R1', 'R2', 'R3', 'Confidence', 'Status', 'Focus time', 'Target date', 'Subject exam'],
        rows: groups.flatMap(({ subject, chapters }) => chapters.flatMap(({ chapter, topics }) => {
          const targetDate = chapter.targetDate || proposed.get(chapter.id);
          const seconds = revisionFocusSeconds(studentFocusSessions, { planId: plan.id, chapterId: chapter.id });
          return revisionUnits([chapter, ...topics]).map((item, index) => [
            subject, chapter.title, item.parentId ? item.title : '',
            ...revisionRounds.map(({ key }) => item[key] ? 'Done' : 'Open'),
            item.confidence ? confidenceLabels[item.confidence] : '', revisionStatus(item), index === 0 ? formatElapsed(seconds) : '',
            targetDate ?? '', plan.subjectExamDates[subject] ?? '',
          ]);
        })),
      });
      close();
    } catch {
      setExportError('The revision checklist could not be downloaded. Try again.');
    } finally {
      setExporting(undefined);
    }
  };

  const controls = (title: string, units: RevisionItem[]) => <RevisionControls title={title} units={units} readOnly={!!plan?.archived}
    onRound={(key, value) => plan && patchRevisionItems(plan.id, units.map(({ id }) => id), { [key]: value })}
    onConfidence={(confidence) => plan && patchRevisionItems(plan.id, units.map(({ id }) => id), { confidence: confidence ?? undefined })} />;

  const selectableTests = studentTests.filter((test) => !test.kind &&
    ((test.date >= today && test.status === 'pending' && (!test.revisionPlanId || test.revisionPlanId === plan?.id || !revisionPlans.some(({ id }) => id === test.revisionPlanId)))
      || test.revisionPlanId === plan?.id));
  const schedule = plan ? revisionSchedule(plan, items, today) : [];

  return <div className="revision-view flex flex-col gap-4">
    <div className={plan ? 'revision-toolbar' : 'revision-toolbar revision-toolbar-empty'}>
      {plan && <label className="revision-plan-select">Revision plan
        <Select aria-label="Revision plan" value={plan.id} onChange={(event) => selectPlan(event.target.value)}>
          {revisionPlans.some(({ archived }) => !archived) && <optgroup label="Active plans">{revisionPlans.filter(({ archived }) => !archived)
            .map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</optgroup>}
          {revisionPlans.some(({ archived }) => archived) && <optgroup label="Archived plans">
            {revisionPlans.filter(({ archived }) => archived).map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </optgroup>}
        </Select>
      </label>}
      <NewRevisionPlanButton onClick={() => onNewPlanOpenChange(true)} />
    </div>
    {message && <p role="status" className="text-sm text-success-text">{message}</p>}
    {!plan && <Card className="revision-empty p-4 md:p-8">
      <div className="flex items-center gap-2.5 md:block">
        <ClipboardCheck aria-hidden="true" className="size-6 shrink-0 md:size-[26px]" />
        <h2 className="text-lg font-bold md:mt-3">Plan your next exam</h2>
      </div>
      <p className="mt-2 max-w-lg text-sm text-text-secondary md:mt-1">Start with your saved syllabus, load a class or exam preset, or add your own material. Each exam has its own checklist and revision rounds.</p>
    </Card>}
    {plan && <>
      <section className="revision-overview" aria-label="Revision summary">
        <div className="revision-overview-head">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="revision-scope">{plan.scope === 'full' ? 'Full Syllabus' : 'Selective Portion'}</span>
              <span className="text-xs font-semibold">{plan.category}</span>
              {plan.archived && <span className="text-xs font-semibold">Archived</span>}
            </div>
            <h2 className="mt-2 break-words text-xl font-extrabold sm:text-2xl">{plan.name}</h2>
            <p className="mt-1 text-sm">{dateLabel(plan.startDate)} – {dateLabel(plan.endDate)}</p>
          </div>
          <dl className="revision-overview-metrics">
            <div><dt>Overall readiness</dt><dd>{revisionReadiness(items)}%</dd></div>
            <div><dt>Days left</dt><dd>{revisionDays(revisionStart(plan, today), plan.endDate)}</dd></div>
            <div><dt>Focus time</dt><dd>{formatElapsed(revisionFocusSeconds(studentFocusSessions, { planId: plan.id }))}</dd></div>
          </dl>
        </div>
        <p className="revision-overview-note text-xs">Readiness is the share of R1–R3 checks completed.</p>
        <div className="revision-subject-meters">
          {groups.map(({ subject, chapters }) => {
            const readiness = revisionReadiness(chapters.flatMap(({ chapter, topics }) => [chapter, ...topics]));
            return <div key={subject} className="revision-subject-meter">
              <div className="flex justify-between gap-2 text-xs font-semibold"><span className="min-w-0 break-words">{subject}</span><span>{readiness}%</span></div>
              <progress className="revision-progress" value={readiness} max={100} aria-label={subject + ' readiness'} />
              {plan.subjectExamDates[subject] && <p className="revision-overview-note mt-1 text-xs">Exam {dateLabel(plan.subjectExamDates[subject])}</p>}
            </div>;
          })}
        </div>
      </section>

      <section className="revision-panel space-y-3" aria-label="Checklist filters and plan actions">
        <div className="revision-checklist-toolbar">
          <div className="revision-filters">
            <label>Subject<Select value={subject} onChange={(event) => setSubject(event.target.value)}>
              <option value="">Any subject</option>
              {groups.map((group) => <option key={group.subject} value={group.subject}>{group.subject}</option>)}
            </Select></label>
            <label>Revision status<Select aria-label="Revision status" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
              {statuses.map((value) => <option key={value}>{value}</option>)}
            </Select></label>
            {plan.scope === 'selective' && <label>Portion scope<Select aria-label="Portion scope" value={portion} onChange={(event) => setPortion(event.target.value)}>
              <option value="all">All material</option><option value="whole">Whole chapters</option><option value="selective">Selected subtopics only</option>
            </Select></label>}
          </div>
          <div className="revision-actions" role="group" aria-label="Revision plan actions">
            <TrackerAction icon={Pencil} label="Edit Plan" disabled={plan.archived} onClick={() => setDialog('edit')} />
            <TrackerAction icon={Upload} label="Import Syllabus" disabled={plan.archived} onClick={() => setDialog('import')} />
            <TrackerAction icon={Copy} label="Duplicate" onClick={duplicate} />
            {isViewAvailable('tests') && <TrackerAction icon={Link2} label="Link a Test" onClick={() => { setTestId(''); setDialog('link'); }} />}
            {plannerModes.length > 0 && <TrackerAction icon={CalendarPlus} label="Auto-Distribute" disabled={plan.archived} onClick={() => setDialog('schedule')} />}
            <TrackerAction icon={Download} label="Export" onClick={() => { setExportError(''); setDialog('export'); }} />
            <TrackerAction icon={plan.archived ? ArchiveRestore : Archive} label={plan.archived ? 'Restore Plan' : 'Archive Plan'}
              onClick={() => archiveRevisionPlan(plan.id, !plan.archived)} />
            <TrackerAction icon={Trash2} label="Delete Plan" variant="danger" onClick={() => setDialog('delete')} />
          </div>
        </div>
        <ul className="revision-round-legend">
          {revisionRounds.map(({ key, label }, index) => <li key={key}><strong>R{index + 1}</strong> {label}</li>)}
        </ul>
      </section>

      <div key={plan.id} className="space-y-3">
        {!visible.length && <p className="revision-panel text-sm text-text-secondary">No checklist items match these filters.</p>}
        {visible.map(({ subject, chapters }) => <details key={subject} open className="revision-subject">
          <summary className="revision-summary-trigger revision-subject-heading">
            {subject} <span>{chapters.length} {chapters.length === 1 ? 'chapter' : 'chapters'}</span>
          </summary>
          <div className="divide-y divide-border-subtle">
            {chapters.map(({ chapter, units, matching }) => {
              const subtopics = matching.filter(({ parentId }) => parentId);
              const seconds = revisionFocusSeconds(studentFocusSessions, { planId: plan.id, chapterId: chapter.id });
              return <div key={chapter.id} className="revision-chapter">
                <div className="revision-check-row">
                  <div className="min-w-0">
                    <h3 className="break-words text-sm font-bold">{chapter.title}</h3>
                    {(!!seconds || chapter.targetDate) && <p className="mt-0.5 text-xs text-text-secondary">
                      {[seconds ? formatElapsed(seconds) + ' focused' : '', chapter.targetDate ? 'Target ' + dateLabel(chapter.targetDate) : ''].filter(Boolean).join(' · ')}
                    </p>}
                  </div>
                  {controls(chapter.title, matching)}
                </div>
                {subtopics.length > 0 && <details open={status !== 'All'}>
                  <summary className="revision-summary-trigger text-xs text-text-secondary">
                    {subtopics.length} {subtopics.length === 1 ? 'subtopic' : 'subtopics'} · {revisionReadiness(units)}% of rounds
                  </summary>
                  <div className="revision-subtopics">
                    {subtopics.map((topic) => <div key={topic.id} className="revision-check-row">
                      <span className="break-words text-sm">{topic.title}</span>
                      {controls(chapter.title + ', ' + topic.title, [topic])}
                    </div>)}
                  </div>
                </details>}
              </div>;
            })}
          </div>
        </details>)}
      </div>
    </>}

    {(dialog === 'new' || (plan && !plan.archived && (dialog === 'edit' || dialog === 'import'))) && <RevisionPlanEditor
      plan={dialog === 'new' ? undefined : plan} savedItems={items} initialImport={dialog === 'import'} onClose={close} onSave={completeSave} />}
    {dialog === 'delete' && plan && <Modal open title="Delete Revision Plan?" onClose={close}>
      <p className="break-words text-sm text-text-secondary">Delete {plan.name} and its revision checklist? Your test scores, study log and scheduled tasks are kept.</p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={close}>Cancel</Button>
        <Button type="button" variant="danger" onClick={() => { deleteRevisionPlan(plan.id); selectPlan(''); close(); }}>Delete Plan</Button>
      </div>
    </Modal>}
    {dialog === 'export' && plan && <Modal open title="Export Revision Plan" onClose={close}>
      <p className="text-sm text-text-secondary">Includes the selected material, round progress, confidence and revision dates.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {(['PDF', 'CSV'] as const).map((format) => <Button key={format} type="button" variant="outline"
          disabled={!!exporting} onClick={() => void download(format)}>{exporting === format ? 'Preparing…' : format}</Button>)}
      </div>
      {exportError && <p role="alert" className="mt-3 text-sm text-danger-text">{exportError}</p>}
    </Modal>}
    {dialog === 'link' && plan && <Modal open title="Link a test" onClose={close}>
      <div className="space-y-3">
        {selectableTests.some((test) => test.revisionPlanId === plan.id) && <ul className="space-y-2">
          {selectableTests.filter((test) => test.revisionPlanId === plan.id).map((test) =>
            <li key={test.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="break-words">{test.title} · {dateLabel(test.date)}</span>
              <Button type="button" size="sm" variant="outline" onClick={() => linkRevisionTest(test.id)}>Unlink</Button>
            </li>)}
        </ul>}
        {selectableTests.some((test) => test.revisionPlanId !== plan.id) ? <>
          <label className="text-sm font-semibold">Upcoming test<Select aria-label="Upcoming test" className="mt-1" value={testId} onChange={(event) => setTestId(event.target.value)}>
            <option value="">Select a test</option>
            {selectableTests.filter((test) => test.revisionPlanId !== plan.id).map((test) =>
              <option key={test.id} value={test.id}>{test.title} · {dateLabel(test.date)}</option>)}
          </Select></label>
          <Button type="button" disabled={!testId} onClick={() => { linkRevisionTest(testId, plan.id); close(); }}>Link Test</Button>
        </> : <p className="text-sm text-text-secondary">Add a pending test in Test Score Tracker to link it here.</p>}
      </div>
    </Modal>}
    {dialog === 'schedule' && plan && <Modal open title="Auto-Distribute Across Date Range" onClose={close}>
      <div className="space-y-3">
        {schedule.length ? <>
          <p className="text-sm text-text-secondary">Add one target per remaining chapter, spread across the available days through each exam date. Existing revision targets keep their dates.</p>
          <ul className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-border-subtle p-3 text-sm">
            {schedule.map(({ chapter, date }) => <li key={chapter.id} className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="min-w-0 break-words">{chapter.subject} · {chapter.title}</span>
              <Badge tone="neutral">{dateLabel(chapter.targetDate ?? date)}</Badge>
            </li>)}
          </ul>
          <div className="flex flex-wrap gap-2">
            {plannerModes.map((destination) => <Button key={destination} type="button" onClick={() => {
              distributeRevision(plan.id, destination);
              setMessage(destination === 'planner' ? 'Revision targets are in Daily Planner.' : 'Revision targets are dated in To-Do List.');
              close();
            }}>{destination === 'planner' ? 'Add to Daily Planner' : 'Add to To-Do List'}</Button>)}
          </div>
        </> : <p className="text-sm text-text-secondary">There are no remaining chapters with dates available for scheduling.</p>}
      </div>
    </Modal>}
  </div>;
}
