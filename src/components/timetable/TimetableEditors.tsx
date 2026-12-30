import { useId, useState } from 'react';
import { Button, Input, Modal, RequiredMark, Select } from '@/components/ui/Primitives';
import { formatTime, overlappingTimeRow, periodMinutes, timeMinutes, timetableColors, weekdays, weekPresets, type TimetableCell } from '@/services/timetable';
import { chapterTitle } from '@/services/syllabus';
import { subjectKey } from '@/services/subjectCategories';
import { timetableKind, timetableModes } from '@/services/timetableModes';
import { plainText } from '@/utils/plainText';
import type { SyllabusChapter } from '@/types/syllabus';
import type { SubjectCategory } from '@/types/scheduler';
import type { TimetableColor, TimetableMode, TimetableRow, TimetableSlot, Weekday } from '@/types/timetable';

export function CustomPresetEditor({ names, initialName, canUseCurrentSchedule = false, onClose, onSave }: {
  names: string[];
  initialName?: string;
  canUseCurrentSchedule?: boolean;
  onClose: () => void;
  onSave: (name: string, useCurrentSchedule: boolean) => void;
}) {
  const [name, setName] = useState(initialName ?? '');
  const [useCurrentSchedule, setUseCurrentSchedule] = useState(false);
  const [error, setError] = useState('');
  const errorId = useId();

  return <Modal open title={initialName ? 'Edit custom preset' : 'Save custom preset'} onClose={onClose}>
    <form className="space-y-4" onSubmit={(event) => {
      event.preventDefault();
      const label = plainText(name).replace(/\s+/g, ' ');
      if (!label) setError('Enter a preset name.');
      else if (names.some((existing) => existing.toLowerCase() === label.toLowerCase())) {
        setError('A preset with that name already exists.');
      } else onSave(label, useCurrentSchedule && canUseCurrentSchedule);
    }}>
      {!initialName && <p className="text-sm text-text-secondary">Save the current weekdays, times, and slots as a reusable preset for this mode.</p>}
      <label className="block text-sm font-semibold">Preset name<RequiredMark />
        <Input className="mt-1" required maxLength={60} value={name}
          aria-describedby={error ? errorId : undefined} aria-invalid={Boolean(error) || undefined}
          onChange={(event) => { setName(event.target.value); setError(''); }} />
      </label>
      {initialName && canUseCurrentSchedule && <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
        <input type="checkbox" className="size-4 shrink-0 accent-accent-primary" checked={useCurrentSchedule}
          onChange={(event) => setUseCurrentSchedule(event.target.checked)} />
        Replace preset with current timetable
      </label>}
      {error && <p id={errorId} role="alert" className="text-sm text-danger-text">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit">Save preset</Button>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
      </div>
    </form>
  </Modal>;
}

export function TimeEditor({ row, rows, onClose, onSave }: {
  row?: TimetableRow;
  rows: TimetableRow[];
  onClose: () => void;
  onSave: (time: Pick<TimetableRow, 'start' | 'end'>) => void;
}) {
  const [start, setStart] = useState(row?.start ?? '08:00');
  const [end, setEnd] = useState(row?.end ?? '08:50');
  const [durationDraft, setDurationDraft] = useState<string>();
  const startMinutes = timeMinutes(start);
  const minutes = periodMinutes({ start, end });
  const maxDuration = Number.isFinite(startMinutes) ? 23 * 60 + 59 - startMinutes : 0;
  const durationValid = durationDraft === undefined || (Number.isInteger(Number(durationDraft)) && Number(durationDraft) > 0 && Number(durationDraft) <= maxDuration);
  const overlap = overlappingTimeRow(rows, { start, end }, row?.id);
  const messageId = useId();
  const valid = Number.isFinite(minutes) && minutes > 0 && durationValid;
  const setDuration = (value: string) => {
    setDurationDraft(value);
    const next = Number(value);
    if (!Number.isFinite(startMinutes) || !Number.isInteger(next) || next < 1 || !(next <= maxDuration)) return;
    setEnd(formatTime(startMinutes + next));
  };

  return <Modal open title={row ? 'Timetable Studio • Edit time row' : 'Timetable Studio • Add time row'} onClose={onClose}>
    <form className="space-y-4" onSubmit={(event) => {
      event.preventDefault();
      if (valid) onSave({ start, end });
    }}>
      <div className="grid grid-cols-2 gap-3">
        <label className="min-w-0 text-sm font-semibold">Start time<RequiredMark />
          <Input className="mt-1" type="time" required aria-describedby={!valid ? messageId : undefined} aria-invalid={!valid || undefined} value={start} onChange={(event) => { setStart(event.target.value); setDurationDraft(undefined); }} />
        </label>
        <label className="min-w-0 text-sm font-semibold">End time<RequiredMark />
          <Input className="mt-1" type="time" required aria-describedby={!valid ? messageId : undefined} aria-invalid={!valid || undefined} value={end} onChange={(event) => { setEnd(event.target.value); setDurationDraft(undefined); }} />
        </label>
      </div>
      <label className="block text-sm font-semibold">Duration (minutes)<RequiredMark />
        <Input className="mt-1" type="number" required inputMode="numeric" min={1} max={Math.max(1, maxDuration || 1)} step={1}
          value={durationDraft ?? (minutes > 0 ? minutes : '')} onChange={(event) => setDuration(event.target.value)} />
      </label>
      {valid && overlap && <p role="status" className="text-sm text-text-secondary">
        This overlaps {overlap.start}–{overlap.end}. Both rows will stay separate.
      </p>}
      {!valid && <p id={messageId} role="status" className="text-sm text-danger-text">
        {durationValid ? 'End time must be later than start time.' : 'Choose a duration that ends before midnight.'}
      </p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!valid}>Save time row</Button>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
      </div>
    </form>
  </Modal>;
}

export function WeekEditor({ days, onClose, onSave }: {
  days: Weekday[];
  onClose: () => void;
  onSave: (days: Weekday[]) => void;
}) {
  const [selected, setSelected] = useState(days);
  return <Modal open title="Timetable Studio • Custom week" onClose={onClose}>
    <form className="space-y-4" onSubmit={(event) => {
      event.preventDefault();
      if (selected.length) onSave(weekdays.filter((day) => selected.includes(day)));
    }}>
      <fieldset className="grid grid-cols-1 gap-1 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold">Choose at least one day<RequiredMark /></legend>
        {weekdays.map((day) => <label key={day} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-2 text-sm hover:bg-bg-elevated">
          <input type="checkbox" className="size-4 accent-accent-primary" checked={selected.includes(day)} onChange={(event) => {
            const checked = event.target.checked;
            setSelected((previous) => checked ? [...previous, day] : previous.filter((item) => item !== day));
          }} />
          {day}
        </label>)}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!selected.length}>Save days</Button>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
      </div>
    </form>
  </Modal>;
}

const colors = Object.keys(timetableColors) as TimetableColor[];

export function SlotEditor({ slot, sourceDay, days, occupiedDays, subtitle, categories, syllabusChapters, syllabusAvailable, mode, onClose, onSave }: {
  slot?: TimetableSlot;
  sourceDay: Weekday;
  days: Weekday[];
  occupiedDays: Weekday[];
  subtitle: string;
  categories: SubjectCategory[];
  syllabusChapters: SyllabusChapter[];
  syllabusAvailable: boolean;
  mode: TimetableMode;
  onClose: () => void;
  onSave: (slot?: TimetableSlot, additionalDays?: Weekday[]) => void;
}) {
  const labels = timetableModes[mode];
  const existingSubject = categories.find(({ id }) => id === slot?.subjectId)
    ?? (slot && mode === 'study' ? categories.find(({ name }) => subjectKey(name) === subjectKey(slot.label)) : undefined);
  const savedLink = slot?.syllabusSelection;
  const savedChapter = syllabusChapters.find((chapter) => chapter.id === savedLink?.chapterId);
  const canRestore = savedChapter && existingSubject
    && subjectKey(savedChapter.subject) === subjectKey(existingSubject.name)
    && (!savedLink?.topicId || savedChapter.topics.some(({ id }) => id === savedLink.topicId));
  const [chapterId, setChapterId] = useState(canRestore ? savedChapter.id : '');
  const [topicId, setTopicId] = useState(canRestore ? savedLink?.topicId ?? '' : '');
  const [selection, setSelection] = useState(existingSubject?.id ?? '');
  const [label, setLabel] = useState(existingSubject?.name ?? slot?.label ?? '');
  const [topic, setTopic] = useState(canRestore ? '' : slot?.topic ?? '');
  const [notes, setNotes] = useState(slot?.notes ?? '');
  const [kind, setKind] = useState(slot ? timetableKind(slot, mode) : labels.kinds[0]);
  const [priority, setPriority] = useState<TimetableSlot['priority']>(slot?.priority ?? 'Medium');
  const [color, setColor] = useState<TimetableColor | ''>(slot?.color ?? '');
  const [selectedDays, setSelectedDays] = useState<Weekday[]>([]);
  const additionalDays = days.filter((day) => day !== sourceDay);
  const repeatDays = additionalDays.filter((day) => selectedDays.includes(day));
  const weekdayTargets = additionalDays.filter((day) => weekPresets['5'].includes(day));
  const replacements = repeatDays.filter((day) => occupiedDays.includes(day));
  const subject = categories.find(({ id }) => id === selection);
  const personal = mode === 'personal';
  const study = mode === 'study';
  const chapters = study && kind !== 'Break' && subject
    ? syllabusChapters.filter((chapter) => subjectKey(chapter.subject) === subjectKey(subject.name)) : [];
  const chapter = chapters.find(({ id }) => id === chapterId);
  const subtopic = chapter?.topics.find(({ id }) => id === topicId);
  const selectChapter = (id: string) => {
    setChapterId(id);
    setTopicId('');
  };
  const optionalSubject = ['Break', 'Self-Study', 'Revision', 'Mock Test'].includes(kind);
  const valid = Boolean(kind && (personal || (study ? subject || optionalSubject || plainText(label) : plainText(label) || kind === 'Break'))
    && (study || plainText(topic) || kind === 'Break'));

  return <Modal open title={slot ? 'Timetable Studio • Edit slot' : 'Timetable Studio • Add slot'} subtitle={subtitle} onClose={onClose}>
    <form className="space-y-4" onSubmit={(event) => {
      event.preventDefault();
      if (!valid) return;
      onSave({
        subjectId: study && kind !== 'Break' ? subject?.id : undefined,
        label: personal || kind === 'Break' ? kind : plainText(subject?.name || label) || kind,
        activityLabel: slot?.activityLabel,
        topic: chapter ? [chapterTitle(chapter), subtopic?.title].filter(Boolean).join(' · ').slice(0, 180)
          : plainText(topic) || (chapterId && kind !== 'Break' ? slot?.topic ?? '' : ''),
        syllabusSelection: chapter ? { chapterId: chapter.id, topicId: subtopic?.id } : undefined,
        notes: plainText(notes),
        kind,
        priority: personal ? priority : undefined,
        color: color || colors[Math.max(0, labels.kinds.findIndex((option) => option === kind))],
      }, repeatDays);
    }}>
      <label className="block text-sm font-semibold">{labels.kind}<RequiredMark />
        <Select className="mt-1" required value={kind} onChange={(event) => setKind(event.target.value)}>
          {!kind && <option value="" disabled>Choose a slot type</option>}
          {kind && !labels.kinds.some((option) => option === kind) && <option>{kind}</option>}
          {labels.kinds.map((option) => <option key={option}>{option}</option>)}
        </Select>
      </label>
      {study && <label className="block text-sm font-semibold">{labels.group}
        <Select aria-label={labels.group} className="mt-1" value={selection} onChange={(event) => {
          setSelection(event.target.value);
          selectChapter('');
        }}>
          <option value="">Choose a subject</option>
          {categories.filter(({ active, id }) => active || id === subject?.id).map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </Select>
        {!subject && slot?.label && !optionalSubject && <span className="mt-1 block text-xs text-text-secondary">Saved subject or activity · {slot.label}</span>}
      </label>}
      {mode === 'work' && <label className="block text-sm font-semibold">{labels.group}{kind !== 'Break' && <RequiredMark />}
        <Input className="mt-1" required={kind !== 'Break'} maxLength={100} value={label} onChange={(event) => setLabel(event.target.value)} />
      </label>}
      {study && kind !== 'Break' && subject && <div className="grid gap-3 sm:grid-cols-2">
        <label className="block min-w-0 text-sm font-semibold">Chapter
          <Select aria-label="Chapter" className="mt-1" disabled={!chapters.length} value={chapter?.id ?? ''} onChange={(event) => selectChapter(event.target.value)}>
            <option value="">Enter a custom topic</option>
            {chapters.map((item) => <option key={item.id} value={item.id}>
              {[item.section, chapterTitle(item)].filter(Boolean).join(' · ')}
            </option>)}
          </Select>
        </label>
        {chapter && <label className="block min-w-0 text-sm font-semibold">Topic
          <Select aria-label="Topic" className="mt-1" value={subtopic?.id ?? ''} onChange={(event) => setTopicId(event.target.value)}>
            <option value="">Whole chapter</option>
            {chapter.topics.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </Select>
        </label>}
        {!chapters.length && syllabusAvailable && <p className="self-center text-xs text-text-secondary">
          Add chapters in Syllabus Tracker to select them here.
        </p>}
      </div>}
      {!chapter && <label className="block text-sm font-semibold">
        {study && kind !== 'Break' && subject ? 'Custom topic' : labels.topic}{!study && kind !== 'Break' && <RequiredMark />}
        <Input className="mt-1" required={!study && kind !== 'Break'} maxLength={180} value={topic} onChange={(event) => setTopic(event.target.value)} />
      </label>}
      <label className="block text-sm font-semibold">{labels.notes}
        <textarea className="mt-1 block w-full rounded-xl border border-border-subtle bg-bg-main p-3 text-sm" rows={2}
          maxLength={240} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </label>
      {personal && <label className="block text-sm font-semibold">Priority Level
        <Select className="mt-1" value={priority} onChange={(event) => setPriority(event.target.value as TimetableSlot['priority'])}>
          {['Low', 'Medium', 'High'].map((option) => <option key={option}>{option}</option>)}
        </Select>
      </label>}
      <fieldset>
        <legend className="mb-1 text-sm font-semibold">Color tag</legend>
        <div className="flex flex-wrap gap-1">
          <label className="flex min-h-11 cursor-pointer items-center gap-1 rounded-full px-2 text-xs">
            <input type="radio" name="timetable-color" value="" className="accent-accent-primary"
              checked={!color} onChange={() => setColor('')} /> Auto
          </label>
          {colors.map((key) => {
            const { name, hex } = timetableColors[key];
            return <label key={key} title={name}
              className="relative grid size-11 cursor-pointer place-items-center rounded-full has-[:focus-visible]:outline has-[:focus-visible]:outline-accent-primary">
              <input type="radio" name="timetable-color" className="peer sr-only" aria-label={name} value={key}
                checked={color === key} onChange={() => setColor(key)} />
              <span className="size-7 rounded-full border border-black/20 peer-checked:outline peer-checked:outline-2 peer-checked:outline-offset-2 peer-checked:outline-accent-primary"
                style={{ backgroundColor: hex }} />
            </label>;
          })}
        </div>
        <p className="mt-1 text-xs text-text-secondary">{color ? timetableColors[color].name : 'A random color is assigned when you save.'}</p>
      </fieldset>
      {additionalDays.length > 0 && <fieldset>
        <legend className="mb-1 text-sm font-semibold">Also apply to</legend>
        <div className="flex flex-wrap gap-1.5">
          <Button type="button" size="sm" variant="outline" disabled={!weekdayTargets.length}
            onClick={() => setSelectedDays(weekdayTargets)}>Weekdays</Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setSelectedDays(additionalDays)}>All days</Button>
          {additionalDays.map((day) => <Button key={day} type="button" size="sm" aria-label={day}
            aria-pressed={repeatDays.includes(day)} variant={repeatDays.includes(day) ? 'primary' : 'outline'}
            onClick={() => setSelectedDays((previous) => previous.includes(day) ? previous.filter((item) => item !== day) : [...previous, day])}>
            {day.slice(0, 3)}
          </Button>)}
        </div>
        {replacements.length > 0 && <p className="mt-2 text-xs text-danger-text" role="status">Existing periods on {replacements.join(', ')} will be replaced.</p>}
      </fieldset>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!valid}>Save slot</Button>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        {slot && <Button type="button" variant="danger" onClick={() => onSave()}>Remove slot</Button>}
      </div>
    </form>
  </Modal>;
}

export function TransferSlotEditor({ source, days, rows, name, onClose, onTransfer }: {
  source: TimetableCell;
  days: Weekday[];
  rows: TimetableRow[];
  name: string;
  onClose: () => void;
  onTransfer: (target: TimetableCell, copy: boolean) => void;
}) {
  const [day, setDay] = useState(source.day);
  const [rowId, setRowId] = useState(source.rowId);
  const targetRow = rows.find(({ id }) => id === rowId);
  const occupied = Boolean(targetRow?.slots[day]);
  const valid = days.includes(day) && targetRow && (rowId !== source.rowId || day !== source.day);

  return <Modal open title="Duplicate / Move period" subtitle={name} onClose={onClose}>
    <form className="space-y-4" onSubmit={(event) => {
      event.preventDefault();
      if (valid) onTransfer({ rowId, day }, false);
    }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">Target day
          <Select className="mt-1" value={day} onChange={(event) => setDay(event.target.value as Weekday)}>
            {days.map((weekday) => <option key={weekday}>{weekday}</option>)}
          </Select>
        </label>
        <label className="text-sm font-semibold">Target time
          <Select className="mt-1" value={rowId} onChange={(event) => setRowId(event.target.value)}>
            {rows.map(({ id, start, end }, index) => <option key={id} value={id}>Row {index + 1} · {start}–{end}</option>)}
          </Select>
        </label>
      </div>
      <p className="text-sm text-text-secondary" role="status">
        {valid ? occupied ? 'Move will swap the two periods. Duplicate will replace the target period.' : 'This time is empty on the target day.'
          : 'Choose a different day or row.'}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!valid}>{valid && occupied ? 'Swap periods' : 'Move period'}</Button>
        <Button type="button" variant="outline" disabled={!valid} onClick={() => onTransfer({ rowId, day }, true)}>Duplicate period</Button>
        <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
      </div>
    </form>
  </Modal>;
}
