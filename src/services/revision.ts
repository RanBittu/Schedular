import { creditedSessionSeconds } from '@/services/focusTime';
import { subjectKey } from '@/services/subjectCategories';
import { chapterTitle } from '@/services/syllabus';
import type { RevisionItem, RevisionLink, RevisionPlan, RevisionRound } from '@/types/revision';
import type { FocusSession } from '@/types/scheduler';
import type { SyllabusChapter } from '@/types/syllabus';
import { isIsoCalendarDate, shiftIsoDate } from '@/utils/dateUtils';

export const revisionRounds: Array<{ key: RevisionRound; label: string }> = [
  { key: 'r1', label: 'Core concepts and textbook' },
  { key: 'r2', label: 'Practice and past questions' },
  { key: 'r3', label: 'Quick summary review' },
];

export const confidenceLabels = { review: 'Needs Review', moderate: 'Moderate', ready: 'Exam Ready' } as const;

export function revisionTree(items: RevisionItem[]) {
  const topics = new Map<string, RevisionItem[]>();
  const subjects = new Map<string, Array<{ chapter: RevisionItem; topics: RevisionItem[] }>>();
  const ordered = [...items].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
  for (const item of ordered) {
    if (!item.parentId) continue;
    const siblings = topics.get(item.parentId) ?? [];
    siblings.push(item);
    topics.set(item.parentId, siblings);
  }
  for (const chapter of ordered) {
    if (chapter.parentId) continue;
    const chapters = subjects.get(chapter.subject) ?? [];
    chapters.push({ chapter, topics: topics.get(chapter.id) ?? [] });
    subjects.set(chapter.subject, chapters);
  }
  return Array.from(subjects, ([subject, chapters]) => ({ subject, chapters }));
}

export function revisionUnits(items: RevisionItem[]) {
  const selected = items.filter(({ selected }) => selected);
  const parents = new Set(selected.flatMap(({ parentId }) => parentId ? [parentId] : []));
  return selected.filter(({ id }) => !parents.has(id));
}

export function revisionReadiness(items: RevisionItem[]) {
  const units = revisionUnits(items);
  const done = units.reduce((count, item) => count + revisionRounds.filter(({ key }) => item[key]).length, 0);
  return units.length ? Math.round(100 * done / (units.length * revisionRounds.length)) : 0;
}

export function revisionStatus(unit: RevisionItem) {
  if (unit.confidence === 'review') return 'Needs Review';
  if (revisionRounds.every(({ key }) => unit[key])) return 'Completed';
  return revisionRounds.some(({ key }) => unit[key]) ? 'In Progress' : 'Unrevised';
}

export function revisionDays(start: string, end: string) {
  if (!isIsoCalendarDate(start) || !isIsoCalendarDate(end) || start > end) return 0;
  return (Date.parse(end) - Date.parse(start)) / 86_400_000 + 1;
}

export function revisionStart(plan: Pick<RevisionPlan, 'startDate'>, today: string) {
  return plan.startDate > today ? plan.startDate : today;
}

export function revisionSchedule(plan: RevisionPlan, items: RevisionItem[], today: string) {
  const start = revisionStart(plan, today);
  const days = revisionDays(start, plan.endDate);
  if (!days) return [];
  const chapters = revisionTree(items).flatMap(({ chapters }) =>
    chapters.filter(({ chapter, topics }) => revisionUnits([chapter, ...topics]).some((item) => revisionStatus(item) !== 'Completed'))
      .map(({ chapter }) => ({ chapter, deadline: plan.subjectExamDates[chapter.subject] || plan.endDate })));
  const available = chapters.filter(({ deadline }) => deadline >= start).sort((a, b) => a.deadline.localeCompare(b.deadline));
  return available.map(({ chapter, deadline }, index) => {
    const offset = available.length > 1 ? Math.round(index * (days - 1) / (available.length - 1)) : 0;
    return { chapter, date: shiftIsoDate(start, Math.min(revisionDays(start, deadline) - 1, offset)) };
  });
}

export function revisionFocusSeconds(sessions: FocusSession[], link: Partial<RevisionLink> & Pick<RevisionLink, 'planId'>) {
  return sessions.reduce((total, session) => session.revisionLink?.planId === link.planId &&
    (!link.chapterId || link.chapterId === session.revisionLink.chapterId) ? total + creditedSessionSeconds(session) : total, 0);
}

export function mergeRevisionChapters(planId: string, existing: RevisionItem[], incoming: SyllabusChapter[], selectAll: boolean, replace = false) {
  const previousItems = new Map(existing.map((item) => [item.sourceKey, item]));
  const byKey = replace ? new Map<string, RevisionItem>() : new Map(previousItems);
  const selectedParents = new Set(existing.flatMap((item) => item.parentId && item.selected ? [item.parentId] : []));
  let position = existing.reduce((max, item) => Math.max(max, item.position + 1), 0);
  const add = (entry: Pick<RevisionItem, 'subject' | 'title' | 'sourceKey' | 'parentId'>) => {
    const previous = byKey.get(entry.sourceKey) ?? previousItems.get(entry.sourceKey);
    const item = previous ? { ...previous, ...entry } : {
      ...entry, id: crypto.randomUUID(), planId, position: position++, selected: selectAll,
    };
    byKey.set(item.sourceKey, item);
    return item;
  };
  for (const chapter of incoming) {
    const key = [subjectKey(chapter.subject), subjectKey(chapter.section ?? ''), subjectKey(chapter.title)];
    const parent = add({ subject: chapter.subject, title: chapterTitle(chapter), sourceKey: JSON.stringify(key) });
    const hasSelectedTopics = selectedParents.has(parent.id);
    for (const topic of chapter.topics) {
      const child = add({ subject: chapter.subject, title: topic.title, parentId: parent.id, sourceKey: JSON.stringify([...key, subjectKey(topic.title)]) });
      if (parent.selected && (selectAll || !hasSelectedTopics) && !previousItems.has(child.sourceKey)) {
        byKey.set(child.sourceKey, { ...child, selected: true });
      }
    }
  }
  const result = [...byKey.values()];
  const tree = revisionTree(result);
  const selectedChapters = new Set(tree.flatMap(({ chapters }) => chapters
    .filter(({ chapter, topics }) => topics.length ? topics.every((item) => item.selected) : chapter.selected)
    .map(({ chapter }) => chapter.id)));
  return result.map((item) => item.parentId ? item : { ...item, selected: selectedChapters.has(item.id) });
}
