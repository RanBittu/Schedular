import { useId, useState, type FormEvent } from 'react';
import { BookOpenCheck, CalendarPlus, ChevronDown, ChevronRight, Download, ExternalLink, ListPlus, Pencil, Play, Plus, RotateCcw, Settings2, Trash2, X, type LucideIcon } from 'lucide-react';
import { Badge, Button, Card, Input, Modal, Select } from '@/components/ui/Primitives';
import { useScheduler } from '@/store/SchedulerContext';
import { appendChapters, chapterMetrics, chapterProgress, chapterTitle, cleanChapterLine, groupSyllabusChapters, languageSections, newChapter,
  normalizeChapter, parseChapterList, setChapterCompletion, syllabusStages } from '@/services/syllabus';
import { isLanguageSubject, normalizeCategoryName, subjectKey } from '@/services/subjectCategories';
import { formatElapsed } from '@/services/focusTime';
import { ncertChapterLinks } from '@/services/ncertChapterLinks';
import { chaptersWithPresetSections, schoolPresetForProfile } from '@/services/syllabusPresets';
import { activeSyllabusPresetId } from '@/services/syllabusPresetImport';
import { subjectColors } from '@/utils/subjectColors';
import { isIsoCalendarDate } from '@/utils/dateUtils';
import type { SyllabusChapter, SyllabusLink, SyllabusStage } from '@/types/syllabus';
import { SyllabusPresetPicker } from './SyllabusPresetPicker';
import { SyllabusBulkDelete } from './SyllabusBulkDelete';
import { NewRevisionPlanButton, RevisionTrackerView } from './RevisionTrackerView';
import { SyllabusExport } from './SyllabusExport';
import './syllabus.css';

const textareaStyle = 'mt-1 block min-h-28 w-full rounded-xl border border-border-subtle bg-bg-main p-3 text-text-primary';
type EntryMode = 'single' | 'bulk' | 'preset' | 'subject';
type TrackerView = 'syllabus' | 'revision';

function TrackerMode({ mode, onChange }: { mode: TrackerView; onChange: (mode: TrackerView) => void }) {
  return <div role="group" aria-label="Tracker mode" className="revision-mode">
    <button type="button" aria-pressed={mode === 'syllabus'} onClick={() => onChange('syllabus')}>Syllabus Tracker</button>
    <button type="button" aria-pressed={mode === 'revision'} onClick={() => onChange('revision')}>Revision Tracker</button>
  </div>;
}

function ManageAction({ icon: Icon, label, onClick, disabled, danger }: {
  icon: LucideIcon; label: string; onClick: () => void; disabled?: boolean; danger?: boolean;
}) {
  return <button type="button" disabled={disabled} onClick={onClick}
    className={`flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left text-sm font-semibold hover:bg-bg-elevated focus-visible:outline-offset-[-3px] disabled:opacity-50 ${danger ? 'text-danger-text' : 'text-text-primary'}`}>
    <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${danger ? 'bg-danger-bg' : 'bg-bg-elevated text-text-secondary'}`}>
      <Icon size={17} aria-hidden="true" />
    </span>
    <span className="flex-1">{label}</span>
    <ChevronRight size={16} aria-hidden="true" className="shrink-0" />
  </button>;
}

export default function SyllabusView() {
  const [mode, setMode] = useState<TrackerView>('syllabus');
  const [revisionOpened, setRevisionOpened] = useState(false);
  const [newRevisionPlanOpen, setNewRevisionPlanOpen] = useState(false);
  const changeMode = (next: TrackerView) => {
    if (next === 'revision') setRevisionOpened(true);
    setMode(next);
  };

  const { activeStudent, categories, syllabus, updateSyllabus, syllabusTests, studentFocusSessions, revisionPlans,
    openSyllabusFocus, isViewAvailable, plannerModes, restoreSchoolSyllabusPreset, scheduleSyllabus, today } = useScheduler();
  const [filter, setFilter] = useState('');
  const [entry, setEntry] = useState<EntryMode>();
  const [editing, setEditing] = useState<SyllabusChapter>();
  const [deleting, setDeleting] = useState<SyllabusChapter>();
  const [scheduling, setScheduling] = useState<{ link: SyllabusLink; title: string }>();
  const [date, setDate] = useState(today);
  const [notice, setNotice] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [resetMode, setResetMode] = useState<'progress' | 'checklist' | 'preset'>();
  const [threshold, setThreshold] = useState('');
  const displayChapters = chaptersWithPresetSections(syllabus.chapters, activeStudent.grade, activeStudent.targetExam);
  const schoolPreset = schoolPresetForProfile(activeStudent.grade, activeStudent.targetExam);
  const pdfLinks = ncertChapterLinks(schoolPreset, syllabus.presetId);
  const subjects = categories.filter(({ name, active }) =>
    active || syllabus.chapters.some((chapter) => subjectKey(chapter.subject) === subjectKey(name)));
  const groups = subjects.map((subject) => {
    const chapters = displayChapters.filter((chapter) => subjectKey(chapter.subject) === subjectKey(subject.name));
    return { ...subject, chapters, ...chapterProgress(chapters) };
  });
  const selected = groups.find(({ id }) => id === filter);
  const populated = groups.filter(({ total }) => total > 0);
  const empty = groups.filter(({ total }) => total === 0);
  const displayed = selected ? [selected] : populated;
  const overall = chapterProgress(syllabus.chapters);
  const toggle = (chapterId: string, completed: boolean, topicId?: string) => updateSyllabus((previous) => ({
    ...previous, chapters: previous.chapters.map((chapter) =>
      chapter.id === chapterId ? setChapterCompletion(chapter, completed, topicId) : chapter),
  }));
  const showSchedule = (link: SyllabusLink, title: string) => {
    setDate(today);
    setScheduling({ link, title });
  };
  const schedule = (destination: 'planner' | 'todos') => {
    if (!scheduling) return;
    scheduleSyllabus(scheduling.link, destination, destination === 'todos' ? today : date);
    setNotice(destination === 'todos' ? 'Linked in today’s To-Do List.' : `Linked in the Planner for ${date}.`);
    setScheduling(undefined);
  };

  const checklist = <div className={revisionOpened ? 'space-y-5 tracker-panel' : 'space-y-5'} hidden={mode !== 'syllabus'}>
    <section aria-labelledby="syllabus-progress-heading" className="syllabus-summary">
      <div className="syllabus-summary-main">
        <div className="syllabus-summary-icon"><BookOpenCheck size={22} aria-hidden="true" /></div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="syllabus-progress-heading" className="text-sm font-bold sm:text-base">Overall completion</h2>
            <strong className="text-3xl font-extrabold tabular-nums sm:text-4xl">{overall.percent}%</strong>
          </div>
          <progress className="syllabus-progress mt-2" max={100} value={overall.percent} aria-label="Overall syllabus completion" />
        </div>
      </div>
      <dl className="syllabus-summary-counts">
        <div><dt>Chapters complete</dt><dd>{overall.completed} / {overall.total}</dd></div>
        <div><dt>Chapters left</dt><dd>{overall.remaining}</dd></div>
      </dl>
    </section>

    {notice && <p role="status" className="text-sm text-success-text">{notice}</p>}
    <div className="syllabus-layout">
      <aside aria-label="Subjects" className="min-w-0">
        <div className="syllabus-subject-select">
          <label className="block text-sm font-bold">Subject
            <Select aria-label="Subject" className="mt-1" value={selected?.id ?? ''} onChange={(event) => setFilter(event.target.value)}>
              <option value="" disabled>Choose a subject</option>
              {groups.map((group) => <option key={group.id} value={group.id}>
                {group.name} ({group.completed}/{group.total})
              </option>)}
            </Select>
          </label>
        </div>
        <div className="syllabus-subject-rail">
          <h2 className="px-1 text-sm font-extrabold">Subjects</h2>
          <div role="group" aria-label="Filter by subject" className="mt-2 space-y-1">
            {populated.map((group) => <button type="button" key={group.id}
              aria-pressed={group.id === selected?.id} onClick={() => setFilter(group.id === selected?.id ? '' : group.id)}
              className="syllabus-subject-progress">
              <span className="flex items-center gap-2 min-w-0">
                <span className="syllabus-subject-dot" style={{ backgroundColor: group.color }} />
                <span className="flex-1 break-words font-bold">{group.name}</span>
                <span className="shrink-0 text-xs tabular-nums text-text-secondary">{group.completed}/{group.total}</span>
              </span>
              <progress className="syllabus-progress mt-2" max={100} value={group.percent} aria-label={group.name + ' completion'} />
            </button>)}
          </div>
          {empty.length > 0 && <details className="syllabus-empty-subjects mt-1">
            <summary className="syllabus-disclosure">
              <ChevronDown size={15} aria-hidden="true" /> Subjects without chapters ({empty.length})
            </summary>
            <div role="group" aria-label="Subjects without chapters" className="space-y-1">
              {empty.map((group) => <button type="button" key={group.id}
                aria-pressed={group.id === selected?.id} onClick={() => setFilter(group.id === selected?.id ? '' : group.id)}
                className="syllabus-subject-progress">
                <span className="flex items-center gap-2">
                  <span className="syllabus-subject-dot" style={{ backgroundColor: group.color }} />
                  <span className="break-words font-bold">{group.name}</span>
                </span>
              </button>)}
            </div>
          </details>}
        </div>
      </aside>

      <div className="min-w-0 space-y-4">
        <div className="syllabus-list-heading">
          <h2 className="text-lg font-extrabold">Chapter checklist</h2>
          {selected && <Button type="button" variant="ghost" size="sm" onClick={() => setFilter('')}>
            <X size={15} aria-hidden="true" /> Clear filter
          </Button>}
        </div>
        {!displayed.some(({ total }) => total) && <Card className="p-5">
          <h3 className="font-bold">{selected ? selected.name : 'Your checklist is empty'}</h3>
          <p className="mt-1 text-sm text-text-secondary">{selected ? 'No chapters for this subject yet.' : 'Add a chapter, paste a list, or load a syllabus preset.'}</p>
        </Card>}
        {displayed.filter(({ total }) => total > 0).map((group) => <section key={group.id} className="syllabus-chapter-group" aria-label={group.name}>
          <header className="syllabus-group-heading">
            <div className="flex min-w-0 items-center gap-2">
              <span className="syllabus-subject-dot" style={{ backgroundColor: group.color }} />
              <h3 className="break-words text-base font-extrabold">{group.name}</h3>
            </div>
            <span className="shrink-0 text-xs font-semibold text-text-secondary">{group.remaining ? group.remaining + ' left' : 'Complete'}</span>
          </header>
          {groupSyllabusChapters(group.chapters, isLanguageSubject(group))
            .map((section) => <div key={section.title} className={section.title ? 'syllabus-book-section' : undefined}>
              {section.title && <div className="syllabus-book-heading">
                <h4 className="min-w-0 break-words font-bold">{section.title}</h4>
                <span className="shrink-0 text-xs text-text-secondary">
                  {section.chapters.filter(({ completed }) => completed).length}/{section.chapters.length} complete
                </span>
              </div>}
              {section.chapters.map((chapter) => {
                const title = chapterTitle(chapter);
                const links = pdfLinks(chapter);
                const metrics = chapterMetrics(chapter.id, studentFocusSessions, syllabusTests, syllabus.revisionThreshold);
                const needsRevision = chapter.stage === 'needs-revision' || metrics.needsRevision;
                return <article key={chapter.id} className="syllabus-chapter" data-revision={needsRevision || undefined}>
                  <div className="syllabus-chapter-row">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <label className="syllabus-check min-w-0 text-sm font-bold sm:text-base">
                          <input type="checkbox" checked={chapter.completed}
                            ref={(input) => { if (input) input.indeterminate = !chapter.completed && chapter.topics.some((topic) => topic.completed); }}
                            onChange={(event) => toggle(chapter.id, event.target.checked)} />
                          <span className={chapter.completed ? 'syllabus-completed' : ''}>{title}</span>
                        </label>
                        {links.map((url, index) => <a key={url} href={url} target="_blank" rel="noreferrer"
                          className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-text-secondary underline underline-offset-2 hover:text-text-primary sm:min-h-8"
                          aria-label={`Open NCERT PDF for ${chapter.title}${links.length > 1 ? `, part ${index + 1}` : ''} (new tab)`}>
                          NCERT PDF{links.length > 1 ? ' ' + (index + 1) : ''} <ExternalLink size={12} aria-hidden="true" />
                        </a>)}
                      </div>
                      <div className="syllabus-chapter-badges">
                        <Badge tone={chapter.completed ? 'sage' : 'neutral'}>{chapter.stage === 'needs-revision'
                          ? chapter.completed ? 'Completed' : 'In Progress' : syllabusStages[chapter.stage]}</Badge>
                        {needsRevision && <Badge tone="bronze">Needs Revision</Badge>}
                        {chapter.revisions > 0 && <Badge tone="neutral">{chapter.revisions} {chapter.revisions === 1 ? 'revision' : 'revisions'}</Badge>}
                        {metrics.seconds > 0 && <Badge tone="neutral">Time spent · {formatElapsed(metrics.seconds)}</Badge>}
                        {metrics.latest !== undefined && <Badge tone="sage">Latest · {Math.round(metrics.latest)}%</Badge>}
                        {metrics.average !== undefined && metrics.average !== metrics.latest &&
                          <Badge tone="neutral">Avg · {Math.round(metrics.average)}%</Badge>}
                        {metrics.tests.some(({ status }) => status === 'pending') && <Badge tone="neutral">Test pending</Badge>}
                      </div>
                    </div>
                    <div className="syllabus-chapter-actions">
                      {!chapter.completed && <ChapterAction label="Schedule" context={title} icon={CalendarPlus}
                        onClick={() => showSchedule({ chapterId: chapter.id }, title)} />}
                      {isViewAvailable('focus') && <ChapterAction label="Study now" context={title} icon={Play} onClick={() => openSyllabusFocus(chapter.id)} />}
                      <ChapterAction label="Edit" context={title} icon={Pencil} onClick={() => setEditing(chapter)} />
                      <ChapterAction label="Delete" context={title} icon={Trash2} onClick={() => setDeleting(chapter)} />
                    </div>
                  </div>
                  {!!chapter.topics.length && <details className="syllabus-topics">
                    <summary className="syllabus-disclosure">
                      <ChevronDown size={16} aria-hidden="true" />
                      Sub-topics · {chapter.topics.filter((topic) => topic.completed).length} / {chapter.topics.length}
                    </summary>
                    <ul className="syllabus-topic-list">
                      {chapter.topics.map((topic) => <li key={topic.id} className="flex items-center justify-between gap-2">
                        <label className="syllabus-check min-w-0 text-sm">
                          <input type="checkbox" checked={topic.completed} onChange={(event) => toggle(chapter.id, event.target.checked, topic.id)} />
                          <span className={topic.completed ? 'syllabus-completed' : ''}>{topic.title}</span>
                        </label>
                        {!topic.completed && <ChapterAction label="Schedule" context={topic.title} icon={CalendarPlus}
                          onClick={() => showSchedule({ chapterId: chapter.id, topicId: topic.id }, topic.title)} />}
                      </li>)}
                    </ul>
                  </details>}
                </article>;
              })}
            </div>)}
        </section>)}
      </div>
    </div>

    {manageOpen && <Modal open title="Manage syllabus" onClose={() => setManageOpen(false)} maxWidthClass="max-w-xl">
      <div className="divide-y divide-border-subtle overflow-hidden rounded-xl border border-border-subtle">
        <ManageAction icon={BookOpenCheck} label={activeSyllabusPresetId(syllabus) ? 'Edit or change preset' : 'Syllabus presets'} onClick={() => { setManageOpen(false); setEntry('preset'); }} />
        <ManageAction icon={ListPlus} label="Bulk paste" disabled={!subjects.length} onClick={() => { setManageOpen(false); setEntry('bulk'); }} />
        <ManageAction icon={Plus} label="Add subject" onClick={() => { setManageOpen(false); setEntry('subject'); }} />
      </div>
      <form className="my-4 space-y-3 rounded-xl border border-border-subtle bg-bg-main p-3 sm:p-4"
        onSubmit={(event) => {
          event.preventDefault();
          const value = Number(threshold);
          if (threshold === '' || !Number.isInteger(value) || value < 0 || value > 100) return;
          updateSyllabus((previous) => ({ ...previous, revisionThreshold: value }));
          setNotice('Revision threshold updated.');
          setManageOpen(false);
        }}>
        <div>
          <label htmlFor="syllabus-revision-threshold" className="block text-sm font-bold">Revision threshold (%)</label>
          <p id="syllabus-revision-help" className="mt-1 text-sm text-text-secondary">Flag a chapter when its latest test score falls below this percentage.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input id="syllabus-revision-threshold" aria-describedby="syllabus-revision-help" type="number" required min={0} max={100} step={1}
            value={threshold} className="w-24" onChange={(event) => setThreshold(event.target.value)} />
          <Button type="submit" variant="outline">Save threshold</Button>
        </div>
      </form>
      <div className="divide-y divide-border-subtle overflow-hidden rounded-xl border border-border-subtle">
        <ManageAction icon={RotateCcw} label="Reset syllabus" disabled={!overall.total && !schoolPreset} onClick={() => {
          setManageOpen(false);
          setResetMode(overall.total ? 'progress' : 'preset');
        }} />
        <ManageAction icon={Trash2} label="Delete selected material" danger disabled={!overall.total} onClick={() => {
          setManageOpen(false);
          setBulkDeleteOpen(true);
        }} />
      </div>
    </Modal>}

    {bulkDeleteOpen && <SyllabusBulkDelete groups={populated}
      close={() => setBulkDeleteOpen(false)} onDeleted={(message) => {
        setBulkDeleteOpen(false);
        setNotice(message);
      }} />}
    {resetMode && <Modal open title="Reset syllabus" onClose={() => setResetMode(undefined)}>
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-bold">Choose how to reset this student’s syllabus</legend>
        {overall.total > 0 && <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border-subtle bg-bg-card p-3">
          <input type="radio" name="syllabus-reset-mode" className="mt-1 size-4 shrink-0 accent-accent-primary"
            checked={resetMode === 'progress'} onChange={() => setResetMode('progress')} />
          <span>
            <strong className="block text-sm">Reset progress</strong>
            <span className="block text-sm text-text-secondary">Keep every chapter and sub-topic. Clear completion, study status, and revision counts. Completed linked planner and to-do items become unfinished.</span>
          </span>
        </label>}
        {overall.total > 0 && <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border-subtle bg-bg-card p-3">
          <input type="radio" name="syllabus-reset-mode" className="mt-1 size-4 shrink-0 accent-accent-primary"
            checked={resetMode === 'checklist'} onChange={() => setResetMode('checklist')} />
          <span>
            <strong className="block text-sm">Clear checklist</strong>
            <span className="block text-sm text-text-secondary">Permanently remove every chapter and sub-topic. Your subjects and existing planner and to-do entries stay in place.</span>
          </span>
        </label>}
        {schoolPreset && <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border-subtle bg-bg-card p-3">
          <input type="radio" name="syllabus-reset-mode" className="mt-1 size-4 shrink-0 accent-accent-primary"
            checked={resetMode === 'preset'} onChange={() => setResetMode('preset')} />
          <span>
            <strong className="block text-sm">Restore {schoolPreset.label} preset</strong>
            <span className="block text-sm text-text-secondary">Replace the checklist with your class preset using your saved course and subject choices. This clears checklist progress and removes custom chapters and sub-topics.</span>
          </span>
        </label>}
      </fieldset>
      <p className="mt-3 text-sm text-text-secondary">
        {resetMode === 'progress'
          ? 'Focus time and test scores stay linked. Low scores can still flag chapters for revision.'
          : 'Focus sessions and test scores stay in their logs.'}
      </p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => setResetMode(undefined)}>Cancel</Button>
        <Button type="button" variant="danger" onClick={() => {
          if (resetMode === 'preset') restoreSchoolSyllabusPreset();
          else updateSyllabus((previous) => ({
            ...previous,
            presetId: resetMode === 'checklist' ? undefined : previous.presetId,
            chapters: resetMode === 'checklist' ? [] : previous.chapters.map((chapter) =>
              setChapterCompletion({ ...chapter, stage: 'not-started', revisions: 0 }, false)),
          }));
          if (resetMode !== 'progress') setFilter('');
          setNotice(resetMode === 'preset' ? `${schoolPreset?.label} preset restored.`
            : resetMode === 'checklist' ? 'Syllabus checklist cleared.' : 'Syllabus progress reset.');
          setResetMode(undefined);
        }}>{resetMode === 'preset' ? 'Restore preset' : resetMode === 'checklist' ? 'Clear checklist' : 'Reset progress'}</Button>
      </div>
    </Modal>}

    {entry === 'preset' && <SyllabusPresetPicker close={() => setEntry(undefined)} onImported={(message) => {
      setEntry(undefined);
      setFilter('');
      setNotice(message);
    }} />}
    {entry && entry !== 'preset' && <AddSyllabusEntries mode={entry} initialSubject={groups.find(({ id }) => id === filter)?.name ?? subjects[0]?.name ?? ''}
      displayChapters={displayChapters} subjects={subjects.map(({ name }) => name)} close={() => setEntry(undefined)} onAdded={(message) => { setEntry(undefined); setNotice(message); }} />}
    {editing && <EditChapter chapter={editing} language={groups.some((group) =>
      subjectKey(group.name) === subjectKey(editing.subject) && isLanguageSubject(group))}
      displayChapters={displayChapters} close={() => setEditing(undefined)}
      save={(update) => {
        updateSyllabus((previous) => ({ ...previous, chapters: previous.chapters.map((item) => {
          if (item.id !== editing.id) return item;
          const stageChanged = update.stage !== editing.stage;
          const changed = {
            ...item,
            ...update,
            stage: stageChanged ? update.stage : item.stage,
            topics: update.topics.map((topic) => ({
              ...topic, completed: item.topics.find(({ id }) => id === topic.id)?.completed ?? item.completed,
            })),
          };
          if (stageChanged && update.stage === 'completed') return setChapterCompletion(changed, true);
          if (stageChanged && (update.stage === 'not-started' || (update.stage === 'in-progress' && item.completed))) {
            return setChapterCompletion(changed, false);
          }
          return normalizeChapter(changed);
        }) }));
        setEditing(undefined);
      }} />}
    {deleting && <Modal open title="Delete chapter?" onClose={() => setDeleting(undefined)}>
      <p className="text-sm text-text-secondary">Remove {chapterTitle(deleting)} and its sub-topics from the checklist. Linked planner tasks, tests, and focus entries stay in their logs.</p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={() => setDeleting(undefined)}>Cancel</Button>
        <Button variant="danger" onClick={() => {
          updateSyllabus((previous) => ({ ...previous, chapters: previous.chapters.filter(({ id }) => id !== deleting.id) }));
          setDeleting(undefined);
        }}>Delete chapter</Button>
      </div>
    </Modal>}
    {scheduling && <Modal open title="Schedule study" onClose={() => setScheduling(undefined)}>
      <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); if (isIsoCalendarDate(date)) schedule('planner'); }}>
        <p className="break-words text-sm font-semibold">{scheduling.title}</p>
        {plannerModes.includes('planner') && <div className="flex flex-wrap items-end gap-2">
          <label className="text-sm font-semibold">Study date
            <Input type="date" required min={today} value={date} className="mt-1 block" onChange={(event) => setDate(event.target.value)} />
          </label>
          <Button type="submit">Schedule in Planner</Button>
        </div>}
        {plannerModes.includes('todos') && <Button type="button" variant="outline" onClick={() => schedule('todos')}>Push to Today’s To-Do</Button>}
        {plannerModes.length < 2 && <p className="text-xs text-text-secondary">Enable {plannerModes.includes('todos') ? 'Daily Planner' : 'To-Do List'} in Settings to schedule there too.</p>}
      </form>
    </Modal>}
    {exportOpen && <SyllabusExport close={() => setExportOpen(false)} />}
  </div>;

  return <div className="syllabus-view touch-controls space-y-5">
    <header className={mode === 'syllabus' ? 'syllabus-page-header' : 'syllabus-header revision-page-header'}>
      <div className="syllabus-page-heading">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{mode === 'syllabus' ? 'Syllabus Tracker' : 'Revision Tracker'}</h1>
        {mode === 'syllabus' && <p className="mt-1 text-sm text-text-secondary">Track what you’ve covered and plan what to study next.</p>}
      </div>
      {mode === 'revision' && !revisionPlans.length &&
        <NewRevisionPlanButton className="revision-header-create" onClick={() => setNewRevisionPlanOpen(true)} />}
      <TrackerMode mode={mode} onChange={changeMode} />
      {mode === 'syllabus' && <div className="syllabus-page-actions" role="group" aria-label="Syllabus actions">
        <Button aria-label="Add chapter" title="Add chapter" onClick={() => setEntry(subjects.length ? 'single' : 'subject')}>
          <Plus size={17} aria-hidden="true" /> <span>Add chapter</span>
        </Button>
        <Button variant="outline" aria-label="Manage syllabus" title="Manage syllabus"
          onClick={() => { setThreshold(String(syllabus.revisionThreshold)); setManageOpen(true); }}>
          <Settings2 size={16} aria-hidden="true" /> <span>Manage syllabus</span>
        </Button>
        <Button variant="outline" aria-label="Export checklist" title="Export checklist" onClick={() => setExportOpen(true)} disabled={!overall.total}>
          <Download size={16} aria-hidden="true" /> <span>Export checklist</span>
        </Button>
      </div>}
    </header>
    {checklist}
    {revisionOpened && <div className="tracker-panel" hidden={mode !== 'revision'}>
      <RevisionTrackerView newPlanOpen={newRevisionPlanOpen} onNewPlanOpenChange={setNewRevisionPlanOpen} />
    </div>}
  </div>;
}

function ChapterAction({ label, context, icon: Icon, onClick }: {
  label: string; context: string; icon: typeof BookOpenCheck; onClick: () => void;
}) {
  return <Button type="button" variant="ghost" size="sm" className="min-h-11 min-w-11 justify-center px-2"
    title={label} aria-label={label + ' ' + context} onClick={onClick}>
    <Icon size={16} aria-hidden="true" />
    {(label === 'Study now' || label === 'Schedule') && <span className="text-xs">{label}</span>}
  </Button>;
}

function AddSyllabusEntries({ mode, initialSubject, subjects, displayChapters, close, onAdded }: {
  mode: Exclude<EntryMode, 'preset'>; initialSubject: string; subjects: string[]; displayChapters: SyllabusChapter[]; close: () => void; onAdded: (message: string) => void;
}) {
  const { categories, changeCategory, syllabus, updateSyllabus } = useScheduler();
  const [subject, setSubject] = useState(initialSubject);
  const [title, setTitle] = useState('');
  const [number, setNumber] = useState('');
  const [lines, setLines] = useState('');
  const [color, setColor] = useState(subjectColors[0].hex);
  const [language, setLanguage] = useState(false);
  const [section, setSection] = useState('');
  const [error, setError] = useState('');
  const existingSubject = (name: string) => categories.find((item) => subjectKey(item.name) === subjectKey(name));
  const addSubject = (name: string) => changeCategory({
    type: 'save', category: { id: crypto.randomUUID(), name, color, active: true, language },
  });
  const category = existingSubject(subject);
  const showSections = category && isLanguageSubject(category);
  const saveChapters = (target: string, entries: ReturnType<typeof parseChapterList>) => {
    if (!target || !entries.length) { setError('Enter at least one chapter.'); return; }
    const additions = entries.map((item) => newChapter(target, { ...item, section: cleanChapterLine(section) || undefined }));
    const count = appendChapters(syllabus.chapters, additions).length - syllabus.chapters.length;
    if (!count) { setError('These chapters are already in this subject.'); return; }
    updateSyllabus((previous) => ({ ...previous, chapters: appendChapters(previous.chapters, additions) }));
    onAdded(count === 1 ? 'Added 1 chapter.' : `Added ${count} chapters.`);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (mode === 'subject') {
      const name = normalizeCategoryName(title);
      if (!name || existingSubject(name)) { setError('Enter a new subject name.'); return; }
      addSubject(name);
      onAdded(`Added ${name}.`);
      return;
    }
    const singleTitle = cleanChapterLine(title);
    const entries = mode === 'bulk' ? parseChapterList(lines) : singleTitle ? [{
      title: singleTitle, number: cleanChapterLine(number),
      topics: lines.split(/\r?\n/).map(cleanChapterLine).filter(Boolean).slice(0, 100),
    }] : [];
    saveChapters(subject, entries);
  };
  const titleText = { single: 'Add chapter', bulk: 'Bulk paste chapters', subject: 'Add subject' }[mode];
  return <Modal open title={titleText} onClose={close}>
    <form className="space-y-3" onSubmit={submit}>
      {mode !== 'subject' && <label className="block text-sm font-semibold">Subject
        <Select required value={subject} onChange={(event) => {
          setSubject(event.target.value);
          setSection('');
        }} className="mt-1">
          {subjects.map((name) => <option key={name}>{name}</option>)}
        </Select>
      </label>}
      {mode !== 'subject' && <SyllabusSectionField value={section} onChange={setSection} language={Boolean(showSections)}
        chapters={displayChapters.filter((chapter) => subjectKey(chapter.subject) === subjectKey(subject))} />}
      {mode === 'subject' && <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
        <input type="checkbox" className="size-4 accent-accent-primary" checked={language}
          onChange={(event) => setLanguage(event.target.checked)} /> Language subject
      </label>}
      {mode === 'single' && <label className="block text-sm font-semibold">Chapter number (optional)
        <Input maxLength={20} value={number} onChange={(event) => setNumber(event.target.value)} className="mt-1" />
      </label>}
      {mode !== 'bulk' && <label className="block text-sm font-semibold">{mode === 'subject' ? 'Subject name' : 'Chapter title'}
        <Input required maxLength={mode === 'subject' ? 100 : 160} value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1" />
      </label>}
      {mode === 'subject' ? <label className="block text-sm font-semibold">Badge color
        <Select value={color} onChange={(event) => setColor(event.target.value)} className="mt-1">
          {subjectColors.map((item) => <option key={item.hex} value={item.hex}>{item.name}</option>)}
        </Select>
      </label> : <label className="block text-sm font-semibold">
        {mode === 'bulk' ? 'Chapters and sub-topics' : 'Sub-topics (one per line, optional)'}
        {mode === 'bulk' && <span className="mt-1 block text-xs font-normal text-text-secondary">
          Put each chapter on its own line. Indent sub-topics or prefix them with a dash. Paste up to 200 chapters at a time.
        </span>}
        <textarea className={textareaStyle} required={mode === 'bulk'} maxLength={60000} value={lines}
          placeholder={mode === 'bulk' ? '1. Real Numbers\n  Prime factorisation\n2. Polynomials' : undefined}
          onChange={(event) => setLines(event.target.value)} />
      </label>}
      {error && <p role="alert" className="text-sm text-danger-text">{error}</p>}
      <div className="flex justify-end"><Button type="submit">{mode === 'bulk' ? 'Add chapters' : titleText}</Button></div>
    </form>
  </Modal>;
}

function SyllabusSectionField({ value, onChange, chapters, language }: {
  value: string; language: boolean; onChange: (value: string) => void; chapters: SyllabusChapter[];
}) {
  const id = useId();
  const sections = [...new Set([...(language ? languageSections : []), ...chapters.flatMap(({ section }) => section ? [section] : [])])];
  return <label className="block text-sm font-semibold">Section or book
    <Input list={id} value={value} maxLength={160} placeholder="Choose a section or enter a book title" className="mt-1"
      onChange={(event) => onChange(event.target.value)} />
    <datalist id={id}>{sections.map((section) => <option key={section} value={section} />)}</datalist>
  </label>;
}

function EditChapter({ chapter, language, displayChapters, close, save }: {
  chapter: SyllabusChapter; language: boolean; displayChapters: SyllabusChapter[]; close: () => void; save: (fields: Pick<SyllabusChapter, 'number' | 'title' | 'section' | 'stage' | 'revisions' | 'topics'>) => void;
}) {
  const [draft, setDraft] = useState(chapter);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const title = cleanChapterLine(draft.title);
    if (!title) return;
    const topics = draft.topics.map((topic) => ({ ...topic, title: cleanChapterLine(topic.title) })).filter((topic) => topic.title);
    save({ title, number: cleanChapterLine(draft.number), section: cleanChapterLine(draft.section ?? ''), stage: draft.stage, revisions: draft.revisions, topics });
  };
  return <Modal open title="Edit chapter" onClose={close}>
    <form className="space-y-3" onSubmit={submit}>
      <div className="grid grid-cols-[5rem_minmax(0,1fr)] gap-2">
        <label className="text-sm font-semibold">Number<Input maxLength={20} className="mt-1" value={draft.number}
          onChange={(event) => setDraft({ ...draft, number: event.target.value })} /></label>
        <label className="text-sm font-semibold">Chapter title<Input required maxLength={160} className="mt-1" value={draft.title}
          onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
      </div>
      <SyllabusSectionField value={draft.section ?? ''} onChange={(section) => setDraft({ ...draft, section })}
        language={language} chapters={displayChapters.filter((item) => subjectKey(item.subject) === subjectKey(chapter.subject))} />
      <div className="grid grid-cols-2 gap-2">
        <label className="text-sm font-semibold">Status<Select aria-label="Status" value={draft.stage} className="mt-1"
          onChange={(event) => setDraft({ ...draft, stage: event.target.value as SyllabusStage })}>
          {Object.entries(syllabusStages).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
        </Select></label>
        <label className="text-sm font-semibold">Revisions completed<Input required type="number" min={0} max={999} step={1}
          value={draft.revisions} className="mt-1" onChange={(event) => setDraft({ ...draft, revisions: Number(event.target.value) })} /></label>
      </div>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-semibold">Sub-topics</legend>
        {draft.topics.map((topic, index) => <div className="flex gap-1.5" key={topic.id}>
          <Input aria-label={`Sub-topic ${index + 1}`} required maxLength={160} value={topic.title} onChange={(event) =>
            setDraft({ ...draft, topics: draft.topics.map((item) => item.id === topic.id ? { ...item, title: event.target.value } : item) })} />
          <ChapterAction label="Remove" context={topic.title || `sub-topic ${index + 1}`} icon={Trash2}
            onClick={() => setDraft({ ...draft, topics: draft.topics.filter(({ id }) => id !== topic.id) })} />
        </div>)}
        {draft.topics.length < 100 && <Button type="button" variant="outline" onClick={() => setDraft({
          ...draft, topics: [...draft.topics, { id: crypto.randomUUID(), title: '', completed: false }],
        })}><Plus size={16} aria-hidden="true" /> Add sub-topic</Button>}
      </fieldset>
      <div className="flex justify-end"><Button type="submit">Save changes</Button></div>
    </form>
  </Modal>;
}
