import { useScheduler } from '@/store/SchedulerContext';
import { chapterTitle } from '@/services/syllabus';

export function SyllabusTestLinks({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const { syllabus } = useScheduler();
  if (!syllabus.chapters.length) return null;
  const selected = syllabus.chapters.filter(({ id }) => value.includes(id)).length;
  return <details className="rounded-xl border border-border-subtle px-3">
    <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold">
      Syllabus chapters{selected ? ` (${selected} linked)` : ' (optional)'}
    </summary>
    <fieldset className="max-h-52 overflow-y-auto">
      <legend className="sr-only">Link this test to syllabus chapters</legend>
      {syllabus.chapters.map((chapter) => <label key={chapter.id} className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={value.includes(chapter.id)} onChange={(event) => onChange(event.target.checked
          ? [...value, chapter.id] : value.filter((id) => id !== chapter.id))} />
        {chapter.subject} · {chapterTitle(chapter)}
      </label>)}
    </fieldset>
  </details>;
}
