import { appendChapters, cleanChapterLine, newChapter, parseChapterList, updateStudentSyllabus } from '@/services/syllabus';
import { getSubjectCatalog, normalizeCategoryName, subjectKey } from '@/services/subjectCategories';
import { presetForProfile, presetSubjectMatches, schoolPresetForProfile, subjectsForPreset, syllabusPresetPacks, type PresetSubject } from '@/services/syllabusPresets';
import { getUseCase } from '@/services/workspaceModes';
import { getSubjectBadgeStyle, STANDARD_SUBJECTS, subjectColors } from '@/utils/subjectColors';
import type { SchedulerDatabase } from '@/types/scheduler';
import type { Syllabus } from '@/types/syllabus';

export type PresetImport = Pick<PresetSubject, 'subject' | 'label' | 'language'> & { entries: ReturnType<typeof parseChapterList> };
const pastedPresetId = 'custom';
const presetHeading = '# Syllabus preset: ';

export function activeSyllabusPresetId(syllabus: Syllabus | undefined) {
  if (!syllabus?.chapters.length) return undefined;
  return syllabus.presetId ?? syllabus.chapters.find(({ presetId }) => presetId)?.presetId;
}

export function presetEntries(preset: PresetSubject): PresetImport {
  const numbers = new Map<string, number>();
  return { subject: preset.subject, label: preset.label, language: preset.language, entries: preset.chapters.map((title) => {
    const section = preset.sections?.[title];
    const key = section ?? '';
    const number = (numbers.get(key) ?? 0) + 1;
    numbers.set(key, number);
    return { title, section, number: String(number), topics: preset.topics?.[title] ?? [] };
  }) };
}

export function presetText(subjects: PresetSubject[], presetId: string) {
  const contents = subjects.map((preset) => {
    const { subject, language, entries } = presetEntries(preset);
    const lines = ['## ' + subject + (language ? ' [language]' : '')];
    let section: string | undefined;
    for (const entry of entries) {
      if (entry.section && entry.section !== section) {
        section = entry.section;
        lines.push('### ' + section);
      }
      lines.push(entry.number + '. ' + entry.title, ...entry.topics.map((topic) => '  - ' + topic));
    }
    return lines.join('\n');
  }).join('\n\n');
  return `${presetHeading}${presetId}\n\n${contents}`;
}

function parsePresetSubjects(source: string): PresetImport[] {
  if (!/^##[ \t]+\S/.test(source)) return [];
  return source.split(/^##[ \t]+/m).slice(1).flatMap((block) => {
    const [header, ...lines] = block.split(/\r?\n/);
    const language = /\s+\[language\]\s*$/i.test(header);
    const subject = normalizeCategoryName(header.replace(/\s+\[language\]\s*$/i, ''));
    if (!subject) return [];
    const [ungrouped, ...sections] = lines.join('\n').split(/^###[ \t]+/m);
    const entries = [...parseChapterList(ungrouped), ...sections.flatMap((part) => {
      const [heading, ...items] = part.split('\n');
      const section = cleanChapterLine(heading);
      return parseChapterList(items.join('\n')).map((entry) => ({ ...entry, section }));
    })];
    return entries.length ? [{ subject, label: subject, language: language || undefined, entries }] : [];
  });
}

export function parsePresetDocument(text: string): { error: string } | { presetId: string; subjects: PresetImport[] } {
  const lines = text.trim().split(/\r?\n/);
  const headings = lines.filter((line) => line.trimStart().startsWith(presetHeading));
  if (headings.length > 1 || (headings.length === 1 && headings[0] !== lines[0])) {
    return { error: 'Paste one preset at a time.' };
  }
  const copiedId = headings[0]?.slice(presetHeading.length).trim();
  const presetId = syllabusPresetPacks.find(({ id }) => id === copiedId)?.id ?? pastedPresetId;
  const subjects = parsePresetSubjects(lines.slice(headings.length).join('\n').trim());
  if (!subjects.length) return { error: 'Add a subject heading starting with ## and list its chapters below.' };
  if (subjects.length > 40) return { error: 'Paste up to 40 subjects at a time.' };
  return { presetId, subjects };
}

export function applyProfileSyllabusPreset(db: SchedulerDatabase, studentId: string, today: string, mode: 'add' | 'restore') {
  const student = db.students.find(({ id }) => id === studentId);
  if (!student) return db;
  const resolvePreset = mode === 'restore' ? schoolPresetForProfile : presetForProfile;
  const pack = resolvePreset(student.grade, student.targetExam);
  if (!pack) return db;
  return importSyllabusSubjects(db, studentId, pack.id, subjectsForPreset(pack, student).map(presetEntries), today, mode);
}

export function importSyllabusSubjects(db: SchedulerDatabase, studentId: string, presetId: string, subjects: PresetImport[], today: string, mode: 'add' | 'replace' | 'restore' = 'add') {
  const student = db.students.find(({ id }) => id === studentId);
  if (!student || getUseCase(student.useCase) !== 'study' || !subjects.length) return db;
  if (mode === 'add' && activeSyllabusPresetId(student.syllabus)) return db;

  const catalog = getSubjectCatalog(db, studentId, 'study');
  const additions = subjects.flatMap((preset, index) => {
    const subject = normalizeCategoryName(preset.subject);
    if (!subject || !preset.entries.length) return [];
    const existing = catalog.find(({ name }) => presetSubjectMatches(name, { ...preset, subject }));
    if (existing) {
      const position = catalog.indexOf(existing);
      catalog[position] = { ...existing, active: true, language: existing.language ?? preset.language };
    } else {
      const color = STANDARD_SUBJECTS.some((name) => name === subject) ? getSubjectBadgeStyle(subject).dot
        : subjectColors[index % subjectColors.length].hex;
      let id = 'syllabus:' + subjectKey(subject);
      while (catalog.some((item) => item.id === id)) id = 'restored:' + id;
      catalog.push({ id, name: subject, color, active: true, language: preset.language, defaultFor: 'study' });
    }
    return preset.entries.map((entry) => ({ ...newChapter(existing?.name ?? subject, entry), presetId }));
  });
  if (!additions.length) return db;
  const updated = updateStudentSyllabus(db,
    studentId, (previous) => {
      const key = (chapter: { subject: string; title: string }) => subjectKey(chapter.subject) + '\0' + subjectKey(chapter.title);
      if (mode === 'restore') {
        const savedByKey = new Map(previous.chapters.map((chapter) => [key(chapter), chapter]));
        const chapters = additions.map((chapter) => {
          const saved = savedByKey.get(key(chapter));
          if (!saved) return chapter;
          const topicIds = new Map(saved.topics.map(({ title, id }) => [subjectKey(title), id]));
          return { ...chapter, id: saved.id, topics: chapter.topics.map((topic) => ({
            ...topic, id: topicIds.get(subjectKey(topic.title)) ?? topic.id,
          })) };
        });
        return { ...previous, presetId, chapters: appendChapters([], chapters) };
      }
      const imported = new Map(additions.map((chapter) => [key(chapter), chapter]));
      const existing = previous.chapters.flatMap((chapter) => {
        const incoming = imported.get(key(chapter));
        if (!incoming) return chapter.presetId ? [] : [chapter];
        const section = chapter.section ?? incoming.section;
        const topics = chapter.topics.length || !incoming.topics.length ? chapter.topics
          : incoming.topics.map((topic) => ({ ...topic, completed: chapter.completed }));
        return [{ ...chapter, ...(chapter.presetId && { presetId }), section, topics }];
      });
      const chapters = appendChapters(existing, additions);
      return { ...previous, presetId, chapters };
    }, today);
  if (mode === 'replace') {
    const previousId = activeSyllabusPresetId(student.syllabus);
    const previousPreset = syllabusPresetPacks.find(({ id }) => id === previousId);
    const previousSubjects = new Set(student.syllabus?.chapters.flatMap(({ subject, presetId }) => presetId ? [subjectKey(subject)] : []));
    const chapters = updated.students.find(({ id }) => id === studentId)?.syllabus?.chapters ?? [];
    const currentSubjects = new Set(chapters.map(({ subject }) => subjectKey(subject)));
    for (const [index, subject] of catalog.entries()) {
      const name = subjectKey(subject.name);
      if (!subject.active || currentSubjects.has(name)) continue;
      const id = subject.id.replace(/^(restored:)+/, '');
      if (previousSubjects.has(name) || id.startsWith('syllabus:')
        || (id.startsWith('default:study:') && previousPreset?.subjects.some((item) => presetSubjectMatches(subject.name, item)))) {
        catalog[index] = { ...subject, active: false };
      }
    }
  }
  return { ...updated, userSubjects: { ...updated.userSubjects, [studentId]: catalog } };
}
