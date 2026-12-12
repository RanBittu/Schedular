import { useId, useState } from 'react';
import { ClipboardPaste, Copy, Download, LibraryBig } from 'lucide-react';
import { Button, Modal, Select } from '@/components/ui/Primitives';
import { useScheduler } from '@/store/SchedulerContext';
import { activeSyllabusPresetId, parsePresetDocument, presetEntries, presetText } from '@/services/syllabusPresetImport';
import { presetForProfile, subjectsForPreset, syllabusPresetPacks, type PresetSubject } from '@/services/syllabusPresets';
import { Class10Courses } from './Class10Courses';
import { PresetSubjectChoices } from './PresetSubjectChoices';

const textareaClass = 'mt-1 min-h-36 w-full resize-y rounded-xl border border-border-subtle bg-bg-main p-3 text-sm text-text-primary';
const replacementHelp = 'Each profile can use one preset. Replacement removes preset chapters outside your selection and hides previous preset subjects with no remaining chapters. Chapters you added by hand and progress on matching chapters are kept.';

export function SyllabusPresetPicker({ close, onImported }: { close: () => void; onImported: (message: string) => void }) {
  const pasteFormId = useId();
  const { activeStudent, importSyllabusPreset, syllabus } = useScheduler();
  const suggested = presetForProfile(activeStudent.grade, activeStudent.targetExam);
  const activeId = activeSyllabusPresetId(syllabus);
  const activePack = syllabusPresetPacks.find((item) => item.id === activeId);
  const [id, setId] = useState(activeId ? '' : suggested?.id ?? '');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasted, setPasted] = useState('');
  const [showCopyText, setShowCopyText] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const pack = id ? syllabusPresetPacks.find((item) => item.id === id) : activePack;
  const subjects = pack ? subjectsForPreset(pack, activeStudent) : [];
  const hasSubjectChoices = pack?.group === 'Entrance and competitive exams' || Boolean(pack?.combinations);
  const importMode = activeId ? 'replace' : 'add';
  const count = subjects.reduce((total, item) => total + item.chapters.length, 0);

  const load = (selected: PresetSubject[], label: string) => {
    if (!pack || !selected.length) return;
    importSyllabusPreset(pack.id, selected.map(presetEntries), importMode);
    onImported(label + ' loaded into your syllabus.');
  };

  const copyPack = async () => {
    if (!pack) return;
    try {
      await navigator.clipboard.writeText(presetText(subjects, pack.id));
      setShowCopyText(false);
      setMessage(hasSubjectChoices ? 'Selected subjects copied.' : 'Entire preset copied.');
    } catch {
      setShowCopyText(true);
      setMessage('Select and copy the preset text below.');
    }
  };

  const loadLabel = activeId ? 'Replace with current'
    : hasSubjectChoices ? 'Use selected subjects' : 'Use entire preset';

  return <Modal open title={activeId ? 'Edit or change preset' : 'Syllabus presets'} onClose={close} maxWidthClass="max-w-2xl"
    footer={pasteOpen ? <div className="flex flex-wrap justify-end gap-2">
      <Button type="button" variant="outline" onClick={() => setPasteOpen(false)}>Browse presets</Button>
      <Button type="submit" form={pasteFormId}>{activeId ? 'Replace with current' : 'Use pasted preset'}</Button>
    </div> : pack && <div className="flex flex-wrap justify-end gap-2">
      <Button type="button" variant="outline" onClick={close}>Cancel</Button>
      <Button type="button" disabled={!subjects.length} onClick={() => load(subjects, pack.label)}>
        <Download size={16} aria-hidden="true" /> {loadLabel}
      </Button>
    </div>}>
    {pasteOpen ? <form id={pasteFormId} className="space-y-3" onSubmit={(event) => {
      event.preventDefault();
      const parsed = parsePresetDocument(pasted);
      if ('error' in parsed) { setError(parsed.error); return; }
      importSyllabusPreset(parsed.presetId, parsed.subjects, importMode);
      onImported('Pasted preset loaded into your syllabus.');
    }}>
      {activeId && <p className="text-sm text-text-secondary">{replacementHelp}</p>}
      <label className="block text-sm font-bold">Preset text
        <span className="mt-1 block font-normal text-text-secondary">
          Paste one copied preset or put each subject under a heading that starts with ##. Use ### for sections, one chapter per line, and indent any sub-topics.
        </span>
        <textarea autoFocus required maxLength={60000} value={pasted}
          onChange={(event) => { setPasted(event.target.value); setError(''); }} className={textareaClass}
          placeholder={'## Physics\n1. Motion\n  Velocity and acceleration\n## Chemistry\n1. Atomic structure'} />
      </label>
      {error && <p role="alert" className="text-sm text-danger-text">{error}</p>}
    </form> : <div className="space-y-4">
      <div className="tracker-preset-panel space-y-3">
        {activeId && <div className="flex items-center gap-3">
          <span className="tracker-preset-icon"><LibraryBig size={19} aria-hidden="true" /></span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-text-secondary">Current preset</p>
            <p className="break-words text-sm font-bold">{activePack?.label ?? 'Pasted preset'}</p>
          </div>
        </div>}
        <label className="block text-sm font-bold">{activeId ? 'Replacement preset' : 'Class or exam'}
          <Select value={id} className="mt-1" onChange={(event) => {
            setId(event.target.value);
            setShowCopyText(false);
            setMessage('');
          }}>
            <option value="">{activePack ? 'Use current preset with updated choices' : 'Choose a class or exam'}</option>
            {(['School classes', 'Entrance and competitive exams'] as const).map((group) => <optgroup key={group} label={group}>
              {syllabusPresetPacks.filter((item) => item.group === group && item.id !== activeId).map((item) =>
                <option key={item.id} value={item.id}>{item.label}</option>)}
            </optgroup>)}
          </Select>
        </label>
      </div>
      {pack?.id === 'Class 10' && <Class10Courses onChange={() => setMessage('')} />}
      {pack && hasSubjectChoices && pack.subjects.length > 1 && <PresetSubjectChoices key={pack.id} pack={pack} onChange={() => {
        setMessage('');
        setShowCopyText(false);
      }} />}
      {pack?.source && <p className="text-sm">
        <a className="text-text-secondary underline underline-offset-2" href={pack.source.url} target="_blank" rel="noreferrer">{pack.source.label}</a>
      </p>}
      {pack && <section className="tracker-preset-panel space-y-3" aria-labelledby="preset-preview-heading">
        <div>
          <h4 id="preset-preview-heading" className="text-sm font-bold">{count} starter chapters across {subjects.length} subjects</h4>
          <p className="mt-1 text-xs text-text-secondary">{activeId ? replacementHelp : 'You can also add subjects individually below.'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => void copyPack()}>
            <Copy size={16} aria-hidden="true" /> {hasSubjectChoices ? 'Copy selected subjects' : 'Copy entire preset'}
          </Button>
          <Button type="button" variant="outline" onClick={() => { setPasteOpen(true); setMessage(''); }}>
            <ClipboardPaste size={16} aria-hidden="true" /> Paste preset
          </Button>
        </div>
        {message && <p role="status" className="mt-2 text-sm text-text-secondary">{message}</p>}
        {showCopyText && <textarea aria-label="Copy preset text" readOnly value={presetText(subjects, pack.id)}
          onFocus={(event) => event.currentTarget.select()} className={textareaClass} />}
      </section>}
      {!pack && <div>
        <p className="mb-2 text-sm text-text-secondary">{activeId ? 'Edit your pasted chapters in the checklist or choose a different preset above.' : 'Choose a preset above or paste one.'}</p>
        <Button type="button" variant="outline" onClick={() => setPasteOpen(true)}><ClipboardPaste size={16} /> Paste preset</Button>
      </div>}
      {pack && <ul className="tracker-form-grid" aria-label="Subjects in preset">
        {subjects.map((item) => <li key={item.subject} className="tracker-preset-subject">
          <div className="min-w-0">
            <p className="break-words text-sm font-bold">{item.label}</p>
            <p className="text-xs text-text-secondary">{item.chapters.length} chapters</p>
          </div>
          {!activeId && <Button type="button" size="sm" variant="ghost" aria-label={'Add ' + item.label} onClick={() => load([item], item.label)}>Add</Button>}
        </li>)}
      </ul>}
    </div>}
  </Modal>;
}
