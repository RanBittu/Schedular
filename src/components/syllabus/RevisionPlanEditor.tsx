import { useAiStatus } from '@/components/ai/useAiStatus';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ClipboardPaste, Download, Layers3, Sparkles } from 'lucide-react';
import { Button, Input, Modal, Select } from '@/components/ui/Primitives';
import { extractRevisionSyllabus } from '@/services/revisionExtract';
import { mergeRevisionChapters, revisionDays, revisionStart, revisionTree, revisionUnits } from '@/services/revision';
import { newChapter, parseChapterList } from '@/services/syllabus';
import { parsePresetDocument, presetEntries } from '@/services/syllabusPresetImport';
import { chaptersWithPresetSections, presetForProfile, subjectsForPreset, syllabusPresetPacks } from '@/services/syllabusPresets';
import { getUseCase } from '@/services/workspaceModes';
import { useScheduler } from '@/store/SchedulerContext';
import { revisionCategories, type RevisionCategory, type RevisionItem, type RevisionPlan } from '@/types/revision';
import type { SyllabusChapter } from '@/types/syllabus';
import { isIsoCalendarDate, shiftIsoDate } from '@/utils/dateUtils';
import { plainText } from '@/utils/plainText';

function Selection({ label, checked, partial, onChange }: {
  label: string; checked: boolean; partial?: boolean; onChange: (value: boolean) => void;
}) {
  return <label className="revision-selection">
    <input type="checkbox" checked={checked} ref={(input) => { if (input) input.indeterminate = !!partial; }}
      onChange={(event) => onChange(event.target.checked)} />
    <span>{label}</span>
  </label>;
}

export function RevisionPlanEditor({ plan, savedItems, initialImport = false, onClose, onSave }: {
  plan?: RevisionPlan; savedItems: RevisionItem[]; initialImport?: boolean; onClose: () => void; onSave: (id: string) => void;
}) {
  const { activeStudent, db, syllabus, saveRevisionPlan, today } = useScheduler();
  const ai = useAiStatus();
  const formId = useId();
  const profilePreset = presetForProfile(activeStudent.grade, activeStudent.targetExam);
  const categoryFor = (value: string) => revisionCategories.find((category) =>
    value.toLowerCase() === category.toLowerCase() || value.startsWith(category + ' ('));
  const [original] = useState(() => plan && { plan, items: savedItems });
  const [draft, setDraft] = useState<RevisionPlan>(() => plan ?? {
    id: crypto.randomUUID(), studentId: activeStudent.id, name: '', category: categoryFor(profilePreset?.id ?? activeStudent.grade) ?? 'Custom', scope: 'full',
    startDate: today, endDate: shiftIsoDate(today, 14), archived: false, subjectExamDates: {},
  });
  const [items, setItems] = useState(() => plan ? savedItems : mergeRevisionChapters(draft.id, [],
    chaptersWithPresetSections(syllabus.chapters, activeStudent.grade, activeStudent.targetExam), true));
  const [source, setSource] = useState<'none' | 'profile' | 'preset' | 'paste' | 'ai'>(initialImport ? 'profile' : 'none');
  const [replaceMaterial, setReplaceMaterial] = useState(!plan && initialImport);
  const [profileId, setProfileId] = useState(activeStudent.id);
  const [presetId, setPresetId] = useState(profilePreset?.id ?? 'Class 10');
  const [pasted, setPasted] = useState('');
  const [pasteSubject, setPasteSubject] = useState('');
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [extracted, setExtracted] = useState<SyllabusChapter[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const request = useRef<AbortController>();
  useEffect(() => () => request.current?.abort(), []);

  const update = (change: Partial<RevisionPlan>) => setDraft((previous) => ({ ...previous, ...change }));
  const groups = revisionTree(items);
  const selectedSubjects = groups.filter(({ chapters }) =>
    chapters.some(({ chapter, topics }) => chapter.selected || topics.some(({ selected }) => selected)));
  const units = revisionUnits(items);
  const days = revisionDays(revisionStart(draft, today), draft.endDate);
  const topicCount = units.filter(({ parentId }) => parentId).length;
  const chapterCount = selectedSubjects.reduce((total, { chapters }) => total + chapters.filter(({ chapter, topics }) =>
    chapter.selected || topics.some(({ selected }) => selected)).length, 0);

  const setSelected = (ids: string[], selected: boolean) => {
    const affected = new Set(ids);
    setItems((previous) => previous.map((item) => affected.has(item.id) ? { ...item, selected } : item));
  };

  const chooseSource = (next: typeof source) => {
    setReplaceMaterial(!plan && (next === 'preset' || next === 'profile'));
    setSource(next);
    setError('');
  };

  const addMaterial = (chapters: SyllabusChapter[]) => {
    if (!chapters.length) { setError('The selected source has no chapters.'); return; }
    setItems((previous) => {
      const subjects = new Map(groups.map(({ subject, chapters }) =>
        [subject, chapters.some(({ chapter, topics }) => chapter.selected || topics.some(({ selected }) => selected))]));
      const result = mergeRevisionChapters(draft.id, previous, chapters, draft.scope === 'full', replaceMaterial);
      if (draft.scope !== 'full') return result;
      return result.map((item) => ({ ...item, selected: replaceMaterial || subjects.get(item.subject) !== false }));
    });
    setExtracted(source === 'ai' ? chapters : []);
    setError('');
    setMessage(`Loaded ${chapters.length} chapters from the source. Review the subjects and portion below.`);
    setSource('none');
  };

  const importMaterial = async () => {
    setError('');
    if (source === 'profile') {
      const profile = db.students.find(({ id }) => id === profileId);
      if (profile?.syllabus) addMaterial(chaptersWithPresetSections(profile.syllabus.chapters, profile.grade, profile.targetExam));
      else setError('This profile has no saved syllabus.');
    }
    if (source === 'preset') {
      const pack = syllabusPresetPacks.find(({ id }) => id === presetId);
      if (pack) addMaterial(subjectsForPreset(pack, activeStudent).map(presetEntries)
        .flatMap(({ subject, entries }) => entries.map((entry) => newChapter(subject, entry))));
    }
    if (source === 'paste') {
      const subject = plainText(pasteSubject).slice(0, 100);
      const text = pasted.trim();
      const structured = /^(##[ \t]+\S|# Syllabus preset:)/.test(text);
      const parsed = structured ? parsePresetDocument(text) : subject ? { subjects: [{ subject, entries: parseChapterList(text) }] }
        : { error: 'Enter a subject and list its chapters, or use a ## heading for each subject.' };
      if ('error' in parsed) { setError(parsed.error ?? 'Could not read the outline.'); return; }
      addMaterial(parsed.subjects.flatMap(({ subject, entries }) => entries.map((entry) => newChapter(subject, entry))));
    }
    if (source === 'ai' && file) {
      const controller = new AbortController();
      request.current = controller;
      setBusy(true);
      try {
        const chapters = await extractRevisionSyllabus(ai.client, file, controller.signal);
        if (!controller.signal.aborted) addMaterial(chapters);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Extraction failed.');
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const name = plainText(draft.name).trim();
    if (!name) { setError('Enter a plan name.'); return; }
    if (!revisionDays(draft.startDate, draft.endDate)) { setError('Choose an end date on or after the start date.'); return; }
    if (!units.length) { setError('Select at least one chapter or subtopic.'); return; }
    const selectedNames = new Set(selectedSubjects.map(({ subject }) => subject));
    const dates = Object.entries(draft.subjectExamDates).filter(([subject, date]) => selectedNames.has(subject) && !!date);
    if (dates.some(([, date]) => !isIsoCalendarDate(date) || date < draft.startDate || date > draft.endDate)) {
      setError('Each subject exam date must be within the revision date range.'); return;
    }
    saveRevisionPlan({ ...draft, name, subjectExamDates: Object.fromEntries(dates) }, items, original);
    onSave(draft.id);
  };

  return <Modal open title={plan ? 'Edit Revision Plan' : 'New Revision Plan'} onClose={onClose} maxWidthClass="max-w-3xl"
    footer={<div className="space-y-2">
      {error && <p role="alert" className="text-sm text-danger-text">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" form={formId} disabled={busy}>Save Revision Plan</Button>
      </div>
    </div>}>
    <form id={formId} className="revision-editor space-y-4" onSubmit={submit}>
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        <div className="tracker-form-grid revision-panel">
          <label>Exam or plan name<Input required maxLength={120} value={draft.name} placeholder="Class 10 Board Final Revision"
            onChange={(event) => update({ name: event.target.value })} /></label>
          <label>Category<Select aria-label="Category" value={draft.category} onChange={(event) => {
            const category = event.target.value as RevisionCategory;
            update({ category });
            const preset = syllabusPresetPacks.find(({ id }) => categoryFor(id) === category);
            if (preset) setPresetId(preset.id);
          }}>{revisionCategories.map((category) => <option key={category}>{category}</option>)}</Select></label>
          <label>Revision start date<Input type="date" required value={draft.startDate}
            onChange={(event) => update({ startDate: event.target.value })} /></label>
          <label>Exam or target end date<Input type="date" required min={draft.startDate} value={draft.endDate}
            onChange={(event) => update({ endDate: event.target.value })} /></label>
        </div>

        <fieldset className="revision-panel space-y-2">
          <legend>Revision scope</legend>
          <div className="tracker-form-grid">
            <label className="revision-selection revision-choice"><input type="radio" name="revision-scope" checked={draft.scope === 'full'}
              onChange={() => {
                update({ scope: 'full' });
                const subjects = new Set(selectedSubjects.map(({ subject }) => subject));
                setItems((previous) => previous.map((item) => ({ ...item, selected: subjects.has(item.subject) })));
              }} /> Full Syllabus Test</label>
            <label className="revision-selection revision-choice"><input type="radio" name="revision-scope" checked={draft.scope === 'selective'}
              onChange={() => update({ scope: 'selective' })} /> Selective Portion Test</label>
          </div>
        </fieldset>

        <section className="revision-panel space-y-3" aria-labelledby="revision-import-heading">
          <h3 id="revision-import-heading" className="text-sm font-bold">Syllabus material</h3>
          <div className="revision-source-choices" role="group" aria-label="Syllabus sources">
            <Button type="button" size="sm" variant="outline" className="tracker-source-button" aria-pressed={source === 'profile'} onClick={() => chooseSource('profile')}><Layers3 size={17} aria-hidden="true" /> Sync from Syllabus Tracker</Button>
            <Button type="button" size="sm" variant="outline" className="tracker-source-button" aria-pressed={source === 'preset'} onClick={() => chooseSource('preset')}><Download size={17} aria-hidden="true" /> Load preset</Button>
            <Button type="button" size="sm" variant="outline" className="tracker-source-button" aria-pressed={source === 'paste'} onClick={() => chooseSource('paste')}><ClipboardPaste size={17} aria-hidden="true" /> Bulk paste</Button>
            {ai.available && <Button type="button" size="sm" variant="outline" className="tracker-source-button" aria-pressed={source === 'ai'} onClick={() => chooseSource('ai')}><Sparkles size={17} aria-hidden="true" /> Extract with AI</Button>}
          </div>
          {source === 'profile' && <label>Syllabus Tracker profile<Select aria-label="Syllabus Tracker profile" value={profileId} onChange={(event) => setProfileId(event.target.value)}>
            {db.students.filter((student) => getUseCase(student.useCase) === 'study').map((student) =>
              <option key={student.id} value={student.id}>{student.name}{student.id === activeStudent.id ? ' (current profile)' : ''}</option>)}
          </Select></label>}
          {source === 'preset' && <label>Class or exam syllabus<Select aria-label="Class or exam syllabus" value={presetId} onChange={(event) => setPresetId(event.target.value)}>
            {syllabusPresetPacks.map((pack) => <option key={pack.id} value={pack.id}>{pack.label}</option>)}
          </Select></label>}
          {source === 'paste' && <div className="space-y-2">
            <label>Subject for a single-subject list<Input maxLength={100} value={pasteSubject} onChange={(event) => setPasteSubject(event.target.value)} /></label>
            <label className="block">Chapters and subtopics
              <span className="block text-xs font-normal text-text-secondary">Use one chapter per line, indent subtopics, or use ## headings for several subjects.</span>
              <textarea className="mt-1 min-h-28 w-full rounded-xl border border-border-subtle bg-bg-main p-2" maxLength={60000}
                value={pasted} onChange={(event) => setPasted(event.target.value)} placeholder={'## Mathematics\n1. Algebra\n  Quadratic equations'} />
            </label>
          </div>}
          {source === 'ai' && <label>PDF or image <span className="text-xs font-normal text-text-secondary">Up to 20 MB. AI reads the entire file. Remove personal details first.</span>
            <Input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={(event) => setFile(event.target.files?.[0])} />
          </label>}
          {source === 'ai' && ai.message && !error && <p role="alert" className="text-sm text-danger-text">{ai.message}</p>}
          {source !== 'none' && items.length > 0 && <Selection label="Replace the current material with this source"
            checked={replaceMaterial} onChange={setReplaceMaterial} />}
          {source !== 'none' && <Button type="button" size="sm" disabled={busy || (source === 'ai' && (!file || !!ai.message))} onClick={() => void importMaterial()}>
            {busy ? 'Extracting…' : source === 'ai' ? 'Extract syllabus' : 'Load material'}
          </Button>}
          {extracted.length > 0 && <details className="text-sm">
            <summary className="cursor-pointer font-bold">Review extracted chapters ({extracted.length})</summary>
            <ul className="max-h-60 space-y-2 overflow-y-auto py-2">
              {extracted.map(chapter => <li key={chapter.id} className="break-words">
                <strong>{chapter.subject} · {[chapter.section, chapter.number, chapter.title].filter(Boolean).join(' ')}</strong>
                <p>{chapter.topics.map(topic => topic.title).join(' · ')}</p>
              </li>)}
            </ul>
            <p>Choose Selective Portion Test to select individual chapters and topics below.</p>
          </details>}
          {message && <p role="status" className="text-xs text-text-secondary">{message}</p>}
        </section>

        {groups.length > 0 && <fieldset className="revision-panel space-y-2">
          <legend>{draft.scope === 'full' ? 'Subjects' : 'Select subjects, chapters or subtopics'}</legend>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setSelected(items.map(({ id }) => id), true)}>Select all</Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setSelected(items.map(({ id }) => id), false)}>Clear selection</Button>
          </div>
          <div className={draft.scope === 'full' ? 'tracker-form-grid' : 'space-y-2'}>
            {groups.map(({ subject, chapters }) => {
              const material = chapters.flatMap(({ chapter, topics }) => [chapter, ...topics]);
              const leaves = chapters.flatMap(({ chapter, topics }) => topics.length ? topics : [chapter]);
              const selected = leaves.filter((item) => item.selected).length;
              const selectSubject = (value: boolean) => setSelected(material.map(({ id }) => id), value);
              const selection = <Selection label={subject} checked={selected === leaves.length} partial={selected > 0 && selected < leaves.length} onChange={selectSubject} />;
              if (draft.scope === 'full') return <div key={subject} className="revision-choice">{selection}</div>;
              return <div key={subject} className="revision-tree-row">
                {selection}
                <details className="pl-3">
                  <summary className="revision-summary-trigger text-sm">Choose material · {selected}/{leaves.length} selected</summary>
                  <div className="flex flex-wrap gap-2 pb-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => selectSubject(true)}>Select all in subject</Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => selectSubject(false)}>Clear</Button>
                  </div>
                  {chapters.map(({ chapter, topics }) => {
                    const all = topics.length ? topics.every((topic) => topic.selected) : chapter.selected;
                    const partial = !all && topics.some((topic) => topic.selected);
                    return <div key={chapter.id} className="revision-tree-row pl-2">
                      <Selection label={chapter.title} checked={all} partial={partial}
                        onChange={(value) => setSelected([chapter.id, ...topics.map(({ id }) => id)], value)} />
                      {topics.map((topic) => <div key={topic.id} className="pl-5">
                        <Selection label={topic.title} checked={topic.selected} onChange={(value) =>
                          setItems((previous) => previous.map((item) => item.id === topic.id ? { ...item, selected: value }
                            : item.id === chapter.id ? { ...item, selected: topics.every((child) => child.id === topic.id ? value : child.selected) } : item))} />
                      </div>)}
                    </div>;
                  })}
                </details>
              </div>;
            })}
          </div>
        </fieldset>}

        {selectedSubjects.length > 0 && <details className="revision-panel">
          <summary className="revision-summary-trigger text-sm font-bold">Subject exam dates (optional)</summary>
          <div className="tracker-form-grid mt-2">
            {selectedSubjects.map(({ subject }) => <label key={subject}>{subject}<Input type="date" min={draft.startDate} max={draft.endDate}
              value={draft.subjectExamDates[subject] ?? ''}
              onChange={(event) => update({ subjectExamDates: { ...draft.subjectExamDates, [subject]: event.target.value } })} /></label>)}
          </div>
        </details>}
      </fieldset>

      <dl className="revision-metrics revision-panel">
        <div><dt>Days remaining</dt><dd>{days}</dd></div>
        <div><dt>Selected material</dt><dd>{chapterCount} {chapterCount === 1 ? 'chapter' : 'chapters'} · {topicCount} subtopics</dd></div>
        <div><dt>Recommended pace</dt><dd>{days && units.length ? `${(units.length / days).toFixed(1)} ${topicCount === 0 ? 'chapters' : topicCount === units.length ? 'subtopics' : 'items'}/day` : '—'}</dd></div>
      </dl>
    </form>
  </Modal>;
}
