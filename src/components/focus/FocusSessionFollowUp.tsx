import { useState } from 'react';
import { Button, Card, Input, Select } from '@/components/ui/Primitives';
import { useScheduler } from '@/store/SchedulerContext';
import { chapterTitle } from '@/services/syllabus';
import type { FocusSession } from '@/types/scheduler';
import type { RevisionRound } from '@/types/revision';

export type FocusCheckOff = { topicId: string } | { itemId: string; round: RevisionRound };

export function FocusSessionFollowUp({ session, remaining, onClose }: {
  session: FocusSession;
  remaining: number;
  onClose: () => void;
}) {
  const { syllabus, revisionPlans, revisionItems, saveFocusSessionDetails } = useScheduler();
  const [note, setNote] = useState('');
  const [target, setTarget] = useState('');
  const [round, setRound] = useState<RevisionRound>('r1');
  const chapter = syllabus.chapters.find(({ id }) => id === session.syllabusChapterId);
  const plan = revisionPlans.find(({ id, archived }) => id === session.revisionLink?.planId && !archived);
  const items = plan ? revisionItems.filter(({ id, parentId, planId, selected }) =>
    selected && planId === plan.id && (id === session.revisionLink?.chapterId || parentId === session.revisionLink?.chapterId)) : [];
  const item = items.find(({ id }) => id === target);
  return <Card className="p-4 sm:p-5">
    <form className="space-y-3" onSubmit={(event) => {
      event.preventDefault();
      const checkOff = target ? item ? { itemId: item.id, round } : { topicId: target } : undefined;
      saveFocusSessionDetails(session.id, note, checkOff);
      onClose();
    }}>
      <div>
        <h2 className="font-bold">Session follow-up{remaining > 1 ? ` (${remaining} remaining)` : ''}</h2>
        <p className="break-words text-sm text-text-secondary">{chapter ? chapterTitle(chapter) : items[0]?.title || session.subject}</p>
      </div>
      <label className="block text-sm font-semibold">Session note (optional)
        <Input className="mt-1" maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} placeholder="What did you cover?" />
      </label>
      {(!!chapter?.topics.length || !!items.length) && <div className="grid gap-3 sm:grid-cols-2">
        <label className="min-w-0 text-sm font-semibold">{items.length ? 'Revision item' : 'Check off a sub-topic'}
          <Select className="mt-1" value={target} onChange={(event) => setTarget(event.target.value)}>
            <option value="">Leave progress as is</option>
            {(items.length ? items : chapter?.topics.filter(({ completed }) => !completed))?.map(({ id, title }) =>
              <option key={id} value={id}>{title}</option>)}
          </Select>
        </label>
        {item && <label className="min-w-0 text-sm font-semibold">Check off revision step
          <Select className="mt-1" value={round} onChange={(event) => setRound(event.target.value as RevisionRound)}>
            {(['r1', 'r2', 'r3'] as const).map((step) => <option key={step} value={step}>
              {step.toUpperCase()}{item[step] ? ' (already complete)' : ''}
            </option>)}
          </Select>
        </label>}
      </div>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={!note.trim() && !target}>Save follow-up</Button>
        <Button type="button" size="sm" variant="outline" onClick={onClose}>Skip</Button>
      </div>
    </form>
  </Card>;
}
