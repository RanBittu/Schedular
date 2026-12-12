import { defaultLanguageSubject, presetForProfile, subjectsForPreset } from '@/services/syllabusPresets';
import type { SchedulerDatabase, StudentProfile, StudyDayItem, SubjectCategory, SyllabusPresetPreferences, TestRecord, UseCase } from '@/types/scheduler';
import { getSubjectBadgeStyle, STANDARD_SUBJECTS, subjectColors } from '@/utils/subjectColors';
import { plainText } from '@/utils/plainText';

const defaultNames = {
  study: STANDARD_SUBJECTS.filter((name) => name !== 'General'),
  work: ['Client Projects', 'Operations', 'Meetings', 'Deep Work'],
  personal: ['Health', 'Finance', 'Home', 'Goals'],
  custom: ['Projects', 'Learning', 'Routines', 'Goals'],
};

export const subjectKey = (name: string) => name.trim().toLowerCase();

export function isLanguageSubject(subject: Pick<SubjectCategory, 'name' | 'language'>) {
  return subject.language ?? defaultLanguageSubject(subject.name);
}

function defaultsFor(mode: UseCase, profile?: Pick<StudentProfile, 'grade' | 'targetExam'> & SyllabusPresetPreferences): SubjectCategory[] {
  const preset = mode === 'study' && profile ? presetForProfile(profile.grade, profile.targetExam) : undefined;
  const names = preset ? subjectsForPreset(preset, profile).map(({ subject }) => subject) : defaultNames[mode];
  return names.map((name, index) => ({
    id: `default:${mode}:${name}`, name, active: true, defaultFor: mode,
    color: mode === 'study' && STANDARD_SUBJECTS.some((subject) => subject === name)
      ? getSubjectBadgeStyle(name).dot : subjectColors[index % subjectColors.length].hex,
  }));
}

function referencedNames(db: SchedulerDatabase, studentId: string, mode: UseCase) {
  const names = new Set<string>();
  const add = (records: ReadonlyArray<{ studentId: string; subject: string }>) => {
    for (const { studentId: owner, subject } of records) {
      if (owner === studentId && subject.trim()) names.add(subject);
    }
  };
  add(db.studyDays);
  add(db.tests);
  add(db.todos ?? []);
  add(db.focusSessions ?? []);
  for (const archive of db.students.find(({ id }) => id === studentId)?.archivedPlanners ?? []) {
    if (archive.snapshot) {
      add(archive.snapshot.studyDays);
      add(archive.snapshot.tests);
    }
  }
  if (mode === 'study') {
    for (const chapter of db.students.find(({ id }) => id === studentId)?.syllabus?.chapters ?? []) names.add(chapter.subject);
  }
  return names;
}

export function getSubjectCatalog(db: SchedulerDatabase, studentId: string, mode: UseCase): SubjectCategory[] {
  const catalog = db.userSubjects?.[studentId] ?? [
    ...defaultsFor(mode, db.students.find(({ id }) => id === studentId)),
    { id: 'default:general', name: 'General', color: '#6B705C', active: true },
  ];
  const known = new Set(catalog.map(({ name }) => subjectKey(name)));
  const discovered: SubjectCategory[] = [];
  for (const name of referencedNames(db, studentId, mode)) {
    const key = subjectKey(name);
    if (known.has(key)) continue;
    known.add(key);
    discovered.push({ id: `legacy:${key}`, name, color: getSubjectBadgeStyle(name).dot, active: true });
  }
  return [...catalog, ...discovered];
}

export function restoreSubjectDefaults(catalog: SubjectCategory[], mode: UseCase, reset = true,
  profile?: Pick<StudentProfile, 'grade' | 'targetExam'> & SyllabusPresetPreferences) {
  const defaults = defaultsFor(mode, profile);
  const matches = (category: SubjectCategory) => defaults.some(({ name }) => subjectKey(name) === subjectKey(category.name));
  if (!reset) {
    const additions = defaults.filter(({ name }) => !catalog.some((category) => subjectKey(category.name) === subjectKey(name)));
    return [...additions.map((category) => {
      let { id } = category;
      while (catalog.some((item) => item.id === id)) id = `restored:${id}`;
      return { ...category, id };
    }), ...catalog];
  }
  const restored = defaults.map((item) => {
    const prior = catalog.find(({ name }) => subjectKey(name) === subjectKey(item.name));
    let id = prior?.id ?? item.id;
    while (!prior && catalog.some((category) => category.id === id)) id = `restored:${id}`;
    return { ...item, id, name: prior?.name ?? item.name, code: prior?.code, language: prior?.language };
  });
  return [...restored, ...catalog.filter((category) => !matches(category))];
}

export function availableCategories(catalog: SubjectCategory[], mode: UseCase, referenced: ReadonlySet<string>) {
  return catalog.filter(({ defaultFor, name }) =>
    !defaultFor || defaultFor === mode || defaultNames[mode].some((item) => subjectKey(item) === subjectKey(name)) || referenced.has(subjectKey(name)));
}

export function getWorkspaceCategories(db: SchedulerDatabase, studentId: string, mode: UseCase) {
  return availableCategories(getSubjectCatalog(db, studentId, mode), mode, new Set([...referencedNames(db, studentId, mode)].map(subjectKey)));
}

export function normalizeCategoryName(value: string) {
  return plainText(value).replace(/\s+/g, ' ').slice(0, 100);
}

export type SubjectAction =
  | { type: 'save'; category: SubjectCategory; editing?: boolean }
  | { type: 'move'; id: string; direction: -1 | 1 }
  | { type: 'toggle'; id: string }
  | { type: 'delete'; id: string; replacementId?: string }
  | { type: 'restore' };

export function countSubjectLinks(db: SchedulerDatabase, studentId: string, name: string) {
  const key = subjectKey(name);
  const matches = (entry: { studentId: string; subject: string }) => entry.studentId === studentId && subjectKey(entry.subject) === key;
  const student = db.students.find(({ id }) => id === studentId);
  const archives = student?.archivedPlanners ?? [];
  const countPlanner = (days: StudyDayItem[], tests: TestRecord[]) => {
    const linkedDays = new Set(days.filter(matches).map(({ id }) => id));
    const linkedTests = tests.filter((test) => matches(test) ||
      (test.studentId === studentId && test.studyDayId && linkedDays.has(test.studyDayId)));
    return linkedDays.size + linkedTests.length;
  };
  return countPlanner(db.studyDays, db.tests) + (db.todos ?? []).filter(matches).length
    + (db.focusSessions ?? []).filter(matches).length
    + (student?.syllabus?.chapters.filter((chapter) => subjectKey(chapter.subject) === key).length ?? 0)
    + archives.reduce((count, { snapshot }) => count + (snapshot ? countPlanner(snapshot.studyDays, snapshot.tests) : 0), 0);
}

export function rewriteSubjectReferences(db: SchedulerDatabase, studentId: string, previousName: string, name?: string) {
  const key = subjectKey(previousName);
  const matches = (record: { studentId: string; subject: string }) => record.studentId === studentId && subjectKey(record.subject) === key;
  const rewrite = <T extends { studentId: string; subject: string }>(records: T[]) => name === undefined
    ? records.filter((record) => !matches(record))
    : records.map((record) => matches(record) ? { ...record, subject: name } : record);

  const rewritePlanner = (days: StudyDayItem[], scores: TestRecord[]) => {
    if (name !== undefined) return { studyDays: rewrite(days), tests: rewrite(scores) };
    const deletedDays = new Set(days.filter(matches).map(({ id }) => id));
    const deletedScores = scores.filter(matches);
    const tests = scores.filter((score) => !matches(score) && !(score.studentId === studentId && score.studyDayId && deletedDays.has(score.studyDayId)));
    const retainedLinks = new Set(tests.filter((score) => score.studentId === studentId).map(({ studyDayId }) => studyDayId));
    const removedLinks = new Set(deletedScores.map(({ studyDayId }) => studyDayId));
    return {
      tests,
      studyDays: days.filter((day) => !matches(day)).map((day) =>
        day.studentId === studentId && removedLinks.has(day.id) && !retainedLinks.has(day.id) ? { ...day, isTest: false } : day),
    };
  };

  return {
    ...db,
    ...rewritePlanner(db.studyDays, db.tests),
    todos: rewrite(db.todos ?? []),
    focusSessions: rewrite(db.focusSessions ?? []),
    students: db.students.map((student) => student.id !== studentId ? student : {
      ...student,
      syllabus: student.syllabus && {
        ...student.syllabus,
        chapters: student.syllabus.chapters.flatMap((chapter) => subjectKey(chapter.subject) !== key ? [chapter]
          : name === undefined ? [] : [{ ...chapter, subject: name }]),
      },
      archivedPlanners: student.archivedPlanners?.map((archive) => {
        if (!archive.snapshot) return archive;
        const changed = rewritePlanner(archive.snapshot.studyDays, archive.snapshot.tests);
        return { ...archive, studyDaysCount: changed.studyDays.filter((day) => !day.timetable?.skipped).length,
          testsCount: changed.tests.length, snapshot: { ...archive.snapshot, ...changed } };
      }),
    }),
  };
}

export function updateSubjectCatalog(db: SchedulerDatabase, studentId: string, mode: UseCase, action: SubjectAction): SchedulerDatabase {
  let catalog = getSubjectCatalog(db, studentId, mode);
  let next = db;
  if (action.type === 'restore') {
    catalog = restoreSubjectDefaults(catalog, mode, true, db.students.find(({ id }) => id === studentId));
  } else {
    const id = action.type === 'save' ? action.category.id : action.id;
    const index = catalog.findIndex((category) => category.id === id);
    const item = catalog[index];
    if (action.type === 'save') {
      if (action.editing && !item) return db;
      const category = { ...action.category, active: item?.active ?? action.category.active,
        name: normalizeCategoryName(action.category.name) };
      if (!category.name || catalog.some((other) => other.id !== id && subjectKey(other.name) === subjectKey(category.name))) return db;
      if (item && item.name !== category.name) next = rewriteSubjectReferences(db, studentId, item.name, category.name);
      if (item) catalog[index] = category;
      else catalog.push(category);
    } else if (!item) {
      return db;
    } else if (action.type === 'move') {
      const visible = getWorkspaceCategories(db, studentId, mode);
      const adjacent = visible[visible.findIndex((category) => category.id === id) + action.direction];
      if (!adjacent) return db;
      const swap = catalog.findIndex((category) => category.id === adjacent.id);
      [catalog[index], catalog[swap]] = [catalog[swap], catalog[index]];
    } else if (action.type === 'toggle') {
      catalog[index] = { ...item, active: !item.active };
    } else {
      const replacement = catalog.find((category) => category.id === action.replacementId && category.id !== id);
      if (action.replacementId && !replacement) return db;
      next = rewriteSubjectReferences(db, studentId, item.name, replacement?.name);
      catalog = catalog.filter((category) => category.id !== id);
    }
  }
  return { ...next, userSubjects: { ...next.userSubjects, [studentId]: catalog } };
}
