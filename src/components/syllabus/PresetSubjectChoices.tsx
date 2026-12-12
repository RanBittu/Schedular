import { Select } from '@/components/ui/Primitives';
import { subjectsForPreset, type PresetPack } from '@/services/syllabusPresets';
import { useScheduler } from '@/store/SchedulerContext';
import type { SyllabusPresetPreferences } from '@/types/scheduler';

export function PresetSubjectChoices({ pack, onChange }: { pack: PresetPack; onChange?: () => void }) {
  const { activeStudent, updateStudentProfile } = useScheduler();
  return <PresetSubjectFields pack={pack} preferences={activeStudent} onChange={(subjects) => {
    updateStudentProfile(activeStudent.id, {
      presetSubjectSelections: { ...activeStudent.presetSubjectSelections, [pack.id]: subjects },
    });
    onChange?.();
  }} />;
}

export function PresetSubjectFields({ pack, preferences, onChange }: {
  pack: PresetPack;
  preferences: SyllabusPresetPreferences;
  onChange: (subjects: string[]) => void;
}) {
  const selected = new Set(subjectsForPreset(pack, preferences).map(({ subject }) => subject));
  const combination = pack.combinations?.find(({ subjects }) =>
    subjects.length === selected.size && subjects.every((subject) => selected.has(subject)));

  return <fieldset className="w-full min-w-0 rounded-xl border border-border-subtle bg-bg-card px-3 pb-3 pt-1">
    <legend className="px-1 text-sm font-bold">{pack.label} subjects</legend>
    {pack.combinations && <>
      <label className="block text-sm font-semibold">{pack.combinationLabel ?? 'Stream'}
        <Select className="mt-1" value={combination?.id ?? ''} onChange={(event) => {
          const next = pack.combinations?.find(({ id }) => id === event.target.value);
          if (next) onChange(next.subjects);
        }}>
          <option value="" disabled>Custom selection</option>
          {pack.combinations.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </Select>
      </label>
      <p className="mt-2 text-xs text-text-secondary">Choose the combination you study. You can adjust its subjects below.</p>
    </>}
    <details className={pack.combinations ? 'mt-2' : undefined}>
      <summary className="cursor-pointer py-3 text-sm font-semibold">Customize subjects ({selected.size} of {pack.subjects.length} selected)</summary>
      <p className="mb-1 text-xs text-text-secondary">Keep at least one subject. Choices save to your profile for this preset.</p>
      <div className="grid gap-x-3 sm:grid-cols-2">
        {pack.subjects.map(({ label, subject }) => {
          const checked = selected.has(subject);
          return <label key={subject} className="flex min-h-11 min-w-0 items-center gap-2 text-sm">
            <input type="checkbox" checked={checked} disabled={checked && selected.size === 1}
              className="size-4 shrink-0 accent-accent-primary"
              onChange={(event) => {
                if (event.target.checked) selected.add(subject);
                else selected.delete(subject);
                onChange([...selected]);
              }} />
            <span className="min-w-0 break-words">{label}</span>
          </label>;
        })}
      </div>
    </details>
  </fieldset>;
}
