import type { FocusSession, SchedulerDatabase, TestRecord } from '@/types/scheduler';
import type { Syllabus, SyllabusChapter, SyllabusLink, SyllabusStage } from '@/types/syllabus';
import { creditedSessionSeconds } from '@/services/focusTime';
import { getUseCase } from '@/services/workspaceModes';
import { subjectKey } from '@/services/subjectCategories';
import { plainText } from '@/utils/plainText';

export const emptySyllabus: Syllabus = { chapters: [], revisionThreshold: 70 };
export const syllabusStages: Record<SyllabusStage, string> = {
  'not-started': 'Not Started',
  'in-progress': 'In Progress',
  completed: 'Completed',
  'needs-revision': 'Needs Revision',
};

export function chapterTitle(chapter: SyllabusChapter) {
  return chapter.number ? chapter.number + ' · ' + chapter.title : chapter.title;
}

export function chapterProgress(chapters: SyllabusChapter[]) {
  const total = chapters.length;
  const completed = chapters.filter((chapter) => chapter.completed).length;
  return { total, completed, remaining: total - completed, percent: total ? Math.round(completed / total * 100) : 0 };
}

export function chapterMetrics(chapterId: string, sessions: FocusSession[], tests: TestRecord[], threshold: number) {
  const seconds = sessions.reduce((sum, session) =>
    session.syllabusChapterId === chapterId ? sum + creditedSessionSeconds(session) : sum, 0);
  const linked = tests.filter((test) => test.kind !== 'review' && test.syllabusChapterIds?.includes(chapterId));
  const scores = linked.flatMap((test, index) => test.status === 'graded' && test.marksObtained !== null && test.maxMarks
    ? [{ score: test.marksObtained / test.maxMarks * 100, date: test.date, gradedAt: test.gradedAt ?? '', index }] : []);
  scores.sort((a, b) => b.date.localeCompare(a.date) || b.gradedAt.localeCompare(a.gradedAt) || b.index - a.index);
  const latest = scores[0]?.score;
  const average = scores.length ? scores.reduce((sum, { score }) => sum + score, 0) / scores.length : undefined;
  return { seconds, latest, average, needsRevision: latest !== undefined && latest < threshold, tests: linked };
}

export function linkedCompletion(chapters: SyllabusChapter[], link?: SyllabusLink) {
  const chapter = chapters.find(({ id }) => id === link?.chapterId);
  return link?.topicId ? chapter?.topics.find(({ id }) => id === link.topicId)?.completed : chapter?.completed;
}

export function normalizeChapter(chapter: SyllabusChapter): SyllabusChapter {
  const completed = chapter.topics.length ? chapter.topics.every((topic) => topic.completed) : chapter.completed;
  const stage = chapter.stage === 'needs-revision' ? chapter.stage
    : completed ? 'completed'
      : chapter.stage === 'completed' || (chapter.stage === 'not-started' && chapter.topics.some((topic) => topic.completed))
        ? 'in-progress' : chapter.stage;
  return completed === chapter.completed && stage === chapter.stage ? chapter : { ...chapter, completed, stage };
}

export function setChapterCompletion(chapter: SyllabusChapter, completed: boolean, topicId?: string): SyllabusChapter {
  if (topicId && !chapter.topics.some(({ id }) => id === topicId)) return chapter;
  return normalizeChapter({
    ...chapter,
    completed,
    topics: chapter.topics.map((topic) => !topicId || topic.id === topicId ? { ...topic, completed } : topic),
  });
}

export function syncSyllabusLinks(db: SchedulerDatabase, studentId: string, chapters: SyllabusChapter[], today?: string) {
  const studyDays = db.studyDays.map((day) => {
    if (day.studentId !== studentId || !day.syllabusLink || day.timetable?.skipped || day.status === 'holiday') return day;
    const completed = linkedCompletion(chapters, day.syllabusLink);
    if (completed === undefined || completed === (day.status === 'completed')) return day;
    return { ...day, status: completed ? 'completed' as const : 'pending' as const };
  });
  const todos = db.todos?.map((todo) => {
    if (todo.studentId !== studentId || !todo.syllabusLink) return todo;
    const completed = linkedCompletion(chapters, todo.syllabusLink);
    if (completed === undefined || completed === todo.completed) return todo;
    const date = !completed && today && db.settings.todoRollover !== false && todo.date < today ? today : todo.date;
    return { ...todo, completed, date };
  });
  return { ...db, studyDays, todos };
}

export function updateStudentSyllabus(db: SchedulerDatabase, studentId: string, update: (value: Syllabus) => Syllabus, today: string) {
  const student = db.students.find(({ id }) => id === studentId);
  if (!student || getUseCase(student.useCase) !== 'study') return db;
  const current = student.syllabus ?? emptySyllabus;
  const updated = update(current);
  const removedPreset = updated.presetId === current.presetId && current.chapters.some((chapter) => chapter.presetId)
    && !updated.chapters.some((chapter) => chapter.presetId);
  const syllabus = updated.presetId && (!updated.chapters.length || removedPreset)
    ? { ...updated, presetId: undefined } : updated;
  if (syllabus === current) return db;
  const next = { ...db, students: db.students.map((entry) => entry === student ? { ...entry, syllabus } : entry) };
  return syllabus.chapters === current.chapters ? next : syncSyllabusLinks(next, studentId, syllabus.chapters, today);
}

export function applyLinkedCompletion(db: SchedulerDatabase, studentId: string, link: SyllabusLink | undefined, complete: boolean, today: string) {
  if (!link) return db;
  return updateStudentSyllabus(db, studentId, (syllabus) => {
    const before = linkedCompletion(syllabus.chapters, link);
    if (before === undefined || before === complete) return syllabus;
    return { ...syllabus, chapters: syllabus.chapters.map((chapter) =>
      chapter.id === link.chapterId ? setChapterCompletion(chapter, complete, link.topicId) : chapter) };
  }, today);
}

export function cleanChapterLine(line: string) {
  return plainText(line).trim().slice(0, 160);
}

export interface ChapterEntry {
  number: string;
  title: string;
  topics: string[];
  section?: string;
}

export const languageSections = ['Reading', 'Grammar', 'Writing', 'Literature', 'Books', 'Listening & Speaking'];

export function groupSyllabusChapters(chapters: SyllabusChapter[], language = false) {
  if (!language && !chapters.some(({ section }) => section)) return [{ title: '', chapters }];
  const groups = new Map<string, { title: string; chapters: SyllabusChapter[] }>();
  for (const chapter of chapters) {
    const title = chapter.section ?? '';
    const key = subjectKey(title);
    const group = groups.get(key);
    if (group) group.chapters.push(chapter);
    else groups.set(key, { title, chapters: [chapter] });
  }
  const order = (title: string) => {
    const index = languageSections.findIndex((section) => subjectKey(section) === subjectKey(title));
    if (!title) return languageSections.length + 1;
    if (index === -1) return languageSections.length - 1;
    return index === languageSections.length - 1 ? languageSections.length : index;
  };
  const sorted = [...groups.values()].sort((a, b) => language ? order(a.title) - order(b.title) : Number(!a.title) - Number(!b.title));
  return sorted.map((group) => ({ ...group, title: group.title || 'Unsorted' }));
}

export function parseChapterList(text: string) {
  const entries: ChapterEntry[] = [];
  for (const line of text.split(/\r?\n/)) {
    const value = cleanChapterLine(line);
    if (!value) continue;
    const last = entries[entries.length - 1];
    if (last && (/^\s+\S/.test(line) || /^[-•]\s+/.test(value))) {
      const topic = cleanChapterLine(value.replace(/^[-•]\s+/, ''));
      if (topic && last.topics.length < 100) last.topics.push(topic);
      continue;
    }
    if (entries.length >= 200) break;
    const match = /^(\d+(?:\.\d+)*)(?:[.):]|\s+-)\s+(.+)$/.exec(value);
    entries.push({ number: match?.[1] ?? '', title: match?.[2] ?? value, topics: [] });

  }
  return entries;
}

export function newChapter(subject: string, entry: ChapterEntry): SyllabusChapter {
  return {
    id: crypto.randomUUID(), subject, section: entry.section, number: entry.number, title: entry.title, completed: false,
    stage: 'not-started', revisions: 0,
    topics: entry.topics.map((title) => ({ id: crypto.randomUUID(), title, completed: false })),
  };
}

export function appendChapters(before: SyllabusChapter[], additions: SyllabusChapter[]) {
  const key = (chapter: SyllabusChapter) => subjectKey(chapter.subject) + '\0' + subjectKey(chapter.title);
  const seen = new Set(before.map(key));
  return [...before, ...additions.filter((chapter) => {
    const id = key(chapter);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  })];
}
