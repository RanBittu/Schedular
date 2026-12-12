import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button, Modal } from '@/components/ui/Primitives';
import { chapterTitle, groupSyllabusChapters, normalizeChapter } from '@/services/syllabus';
import { isLanguageSubject } from '@/services/subjectCategories';
import { useScheduler } from '@/store/SchedulerContext';
import type { SubjectCategory } from '@/types/scheduler';
import type { SyllabusChapter } from '@/types/syllabus';

type SubjectGroup = SubjectCategory & { chapters: SyllabusChapter[] };
type Deletion = Map<string, true | Set<string>>;

function SelectionCheck({ label, checked, partial, onChange }: {
  label: string; checked: boolean; partial?: boolean; onChange: (checked: boolean) => void;
}) {
  return <label className="flex min-h-11 cursor-pointer items-center gap-2 break-words text-sm">
    <input type="checkbox" className="size-4 shrink-0 accent-accent-primary" checked={checked}
      ref={(input) => { if (input) input.indeterminate = Boolean(partial); }}
      onChange={(event) => onChange(event.target.checked)} />
    <span className="min-w-0">{label}</span>
  </label>;
}

function deleteSelection(chapters: SyllabusChapter[], selection: Deletion) {
  return chapters.flatMap((chapter) => {
    const target = selection.get(chapter.id);
    if (target === true) return [];
    if (!target) return [chapter];
    const topics = chapter.topics.filter(({ id }) => !target.has(id));
    return topics.length === chapter.topics.length ? [chapter] : [normalizeChapter({ ...chapter, topics })];
  });
}

export function SyllabusBulkDelete({ groups, close, onDeleted }: {
  groups: SubjectGroup[]; close: () => void; onDeleted: (message: string) => void;
}) {
  const { updateSyllabus } = useScheduler();
  const [selection, setSelection] = useState<Deletion>(new Map());
  const [confirm, setConfirm] = useState(false);

  const affected = groups.flatMap(({ chapters }) => chapters).reduce((count, chapter) => {
    const target = selection.get(chapter.id);
    if (target === true) return { chapters: count.chapters + 1, topics: count.topics + chapter.topics.length };
    if (target) return { ...count, topics: count.topics + chapter.topics.filter(({ id }) => target.has(id)).length };
    return count;
  }, { chapters: 0, topics: 0 });

  const hasSelection = affected.chapters > 0 || affected.topics > 0;
  const counts = [
    affected.chapters ? `${affected.chapters} ${affected.chapters === 1 ? 'chapter' : 'chapters'}` : '',
    affected.topics ? `${affected.topics} ${affected.topics === 1 ? 'sub-topic' : 'sub-topics'}` : '',
  ].filter(Boolean).join(' and ');

  const checkChapters = (chapters: SyllabusChapter[], checked: boolean) => setSelection((previous) => {
    const next = new Map(previous);
    for (const { id } of chapters) {
      if (checked) next.set(id, true);
      else next.delete(id);
    }
    return next;
  });

  const checkTopic = (chapter: SyllabusChapter, topicId: string, checked: boolean) => setSelection((previous) => {
    const next = new Map(previous);
    const selected = previous.get(chapter.id);
    const topics = new Set(selected === true ? chapter.topics.map(({ id }) => id) : selected);
    if (checked) topics.add(topicId);
    else topics.delete(topicId);
    if (topics.size) next.set(chapter.id, topics);
    else next.delete(chapter.id);
    return next;
  });

  const portion = (chapters: SyllabusChapter[]) => {
    const checked = chapters.every(({ id }) => selection.get(id) === true);
    return { checked, partial: !checked && chapters.some(({ id }) => selection.has(id)) };
  };

  return <Modal open title={confirm ? 'Delete selected syllabus material?' : 'Select syllabus material to delete'} onClose={close} maxWidthClass="max-w-2xl">
    {confirm && <>
      <p className="text-sm">Permanently delete {counts} from the checklist?</p>
      <p className="mt-2 text-sm text-text-secondary">Your subjects and existing planner, to-do, focus, and test records stay in place.</p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" autoFocus onClick={() => setConfirm(false)}>Back to selection</Button>
        <Button type="button" variant="danger" disabled={!hasSelection} onClick={() => {
          updateSyllabus((previous) => ({ ...previous, chapters: deleteSelection(previous.chapters, selection) }));
          onDeleted(`Deleted ${counts} from the syllabus.`);
        }}>Delete selected</Button>
      </div>
    </>}
    <div hidden={confirm}>
      <p className="text-sm text-text-secondary">Select a subject or book to include every chapter in it. Expand a chapter to choose only specific sub-topics.</p>
      <div className="mt-3 space-y-2">
        {groups.map((group) => <details key={group.id} className="rounded-xl border border-border-subtle bg-bg-card px-3 sm:px-4">
          <summary className="syllabus-disclosure syllabus-delete-subject"><ChevronDown size={16} aria-hidden="true" />
            <span className="min-w-0 break-words">{group.name}</span>
          </summary>
          <div className="border-t border-border-subtle pb-2">
            <SelectionCheck label={`Select every chapter in ${group.name}`} {...portion(group.chapters)}
              onChange={(checked) => checkChapters(group.chapters, checked)} />
            {groupSyllabusChapters(group.chapters, isLanguageSubject(group)).map((book) => <div key={book.title} className="border-t border-border-subtle pl-2 sm:pl-3">
              {book.title && <div className="font-bold">
                <SelectionCheck label={`Select ${book.title}`} {...portion(book.chapters)}
                  onChange={(checked) => checkChapters(book.chapters, checked)} />
              </div>}
              <ul className={book.title ? 'pl-2 sm:pl-3' : undefined}>
                {book.chapters.map((chapter) => {
                  const selected = selection.get(chapter.id);
                  const title = chapterTitle(chapter);
                  return <li key={chapter.id} className="border-t border-border-subtle">
                    <SelectionCheck label={title} checked={selected === true} partial={Boolean(selected && selected !== true)}
                      onChange={(checked) => checkChapters([chapter], checked)} />
                    {chapter.topics.length > 0 && <details className="pl-4">
                      <summary className="syllabus-disclosure"><ChevronDown size={15} aria-hidden="true" />
                        Sub-topics for {chapter.title}
                      </summary>
                      <ul className="pl-3">{chapter.topics.map((topic) => <li key={topic.id}>
                        <SelectionCheck label={topic.title} checked={selected === true || Boolean(selected?.has(topic.id))}
                          onChange={(checked) => checkTopic(chapter, topic.id, checked)} />
                      </li>)}</ul>
                    </details>}
                  </li>;
                })}
              </ul>
            </div>)}
          </div>
        </details>)}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p aria-live="polite" className="text-sm font-semibold">{hasSelection ? counts + ' selected' : '0 chapters selected'}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={close}>Cancel</Button>
          <Button type="button" variant="danger" disabled={!hasSelection} onClick={() => setConfirm(true)}>Review deletion</Button>
        </div>
      </div>
    </div>
  </Modal>;
}
