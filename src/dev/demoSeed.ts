import { subjectKey } from '@/services/subjectCategories';
import { class10Subjects } from '@/services/syllabusPresets';
import type { SyllabusChapter } from '@/types/syllabus';
import { makeTimetablePreset } from '@/services/timetableModes';
import { timetableColors, timetableDays } from '@/services/timetable';
import { newWorkspace } from '@/services/workspaceDefaults';
import { addDays, getDayName, toIsoDate } from '@/utils/dateUtils';
import type { SchedulerDatabase, TodoItem } from '@/types/scheduler';
import type { TimetableColor, WeeklyTimetable } from '@/types/timetable';

const subjects = ['Mathematics', 'Science', 'Social Science', 'English', 'Hindi', 'IT-402'];
const colors: TimetableColor[] = ['sage', 'olive', 'sand', 'cream', 'clay', 'sage'];
const chapters = [
  'Quadratic equations', 'Light and reflection', 'Federalism', 'A Letter to God', 'सूरदास के पद', 'Digital documentation',
  'Arithmetic progressions', 'Chemical reactions', 'Resources and development', 'Nelson Mandela', 'राम-लक्ष्मण-परशुराम संवाद', 'Electronic spreadsheets',
  'Triangles', 'Electricity', 'Money and credit', 'Writing a formal letter', 'व्याकरण अभ्यास', 'Database management',
];
const marks = [[74, 80], [36, 40], [51, 80], [78, 80], [31, 40], [45, 50], [72, 80], [38, 40], [69, 80]];

export function addDemoStudioSamples(timetable: WeeklyTimetable) {
  timetable.workspaceSchedules ??= {};
  timetable.workspaceSchedules.work ??= makeTimetablePreset('work', 'workweek', [
    { id: 'demo-product', name: 'Product Launch', color: '#CCD5AE', active: true, defaultFor: 'work' },
    { id: 'demo-operations', name: 'Operations', color: '#D4A373', active: true, defaultFor: 'work' },
  ], 'Sprint 12');
  timetable.workspaceSchedules.personal ??= makeTimetablePreset('personal', 'balanced-week', [], 'Typical week');
}

export function addDemoSyllabus(db: SchedulerDatabase) {
  const student = db.students.find(({ id }) => id === 'demo-student');
  if (!student || student.syllabus) return;
  const syllabusChapters: SyllabusChapter[] = class10Subjects.flatMap((preset, index) => {
    const existing = chapters.filter((_, chapterIndex) => chapterIndex % subjects.length === index);
    const existingKeys = new Set(existing.map(subjectKey));
    return [...existing, ...preset.chapters.slice(3).filter((title) => !existingKeys.has(subjectKey(title))).slice(0, 2)]
      .map((title, chapterIndex) => {
        const id = `demo-chapter-${index}-${chapterIndex}`;
        const day = db.studyDays.find((entry) => entry.studentId === student.id && entry.id.startsWith('demo-day-')
          && entry.subject === subjects[index] && entry.topic === title);
        const completed = day?.status === 'completed' || (chapterIndex === 3 && index < 2);
        const topicTitles = index === 0 && chapterIndex === 0 ? ['Factorisation', 'Quadratic formula', 'Nature of roots']
          : index === 1 && chapterIndex === 0 ? ['Laws of reflection', 'Ray diagrams', 'Mirror formula']
            : index === 5 && chapterIndex === 2 ? ['Create tables', 'Set primary keys', 'Write queries'] : [];
        if (day) day.syllabusLink = { chapterId: id };
        return {
          id, subject: subjects[index], number: String(chapterIndex + 1), title, completed, revisions: completed && index < 3 ? 1 : 0,
          stage: completed ? 'completed' : chapterIndex < 3 ? 'in-progress' : 'not-started',
          topics: topicTitles.map((topic, topicIndex) => ({ id: id + '-' + topicIndex, title: topic, completed })),
        };
      });
  });
  student.syllabus = { chapters: syllabusChapters, revisionThreshold: 70 };
  for (const test of db.tests) {
    if (test.studentId !== student.id || !test.id.startsWith('demo-test-') || !test.studyDayId) continue;
    const id = db.studyDays.find((day) => day.studentId === student.id && day.id === test.studyDayId)?.syllabusLink?.chapterId;
    if (id) test.syllabusChapterIds = [id];
  }
  for (const session of db.focusSessions ?? []) {
    if (session.studentId !== student.id || !session.id.startsWith('demo-focus-')) continue;
    session.syllabusChapterId = syllabusChapters.find((chapter) => chapter.subject === session.subject)?.id;
  }
}
export function seedDemo(): SchedulerDatabase {
  const studentId = 'demo-student';
  const now = new Date();
  const onDay = (offset: number) => toIsoDate(addDays(now, offset));
  const subjectId = (index: number) => 'demo-subject-' + index;
  const academicYear = now.getFullYear() - Number(now.getMonth() < 3);
  const timetable: WeeklyTimetable = {
    includeSunday: false,
    academicSession: academicYear + '–' + (academicYear + 1),
    rows: [],
  };
  timetable.rows = [
    ['08:00', '08:50'], ['09:00', '09:50'], ['10:00', '10:50'], ['12:20', '13:00'], ['16:30', '17:15'],
  ].map(([start, end], index) => ({
    id: 'demo-period-' + index, start, end,
    slots: Object.fromEntries(timetableDays(timetable).map((day, dayIndex) => {
      const subject = (index + dayIndex) % subjects.length;
      if (index === 3) return [day, { label: 'Lunch Break', kind: 'Break', topic: '', notes: '', color: 'cream' }];
      if (index === 4) return [day, { label: 'Self-Study', kind: 'Self-Study', topic: chapters[subject], notes: 'Practice and revision', color: 'sand' }];
      return [day, {
        subjectId: subjectId(subject), label: subjects[subject], kind: subject === 5 ? 'Lab' : 'Lecture', color: colors[subject],
        topic: chapters[subject + (index === 2 ? 6 : 0)], notes: subject === 5 ? 'Computer Lab' : 'Room 10B',
      }];
    })),
  }));

  const db = newWorkspace({
    id: studentId, email: '', name: 'Demo Student', grade: 'Class 10 CBSE', useCase: 'study', plannerModes: ['planner', 'todos'],
  }, undefined, { seedSyllabus: false });
  addDemoStudioSamples(timetable);
  db.students[0] = { ...db.students[0], plannerName: 'Class 10 Study Plan', timetable };
  db.userSubjects = {
    [studentId]: subjects.map((name, index) => ({ id: subjectId(index), name, color: timetableColors[colors[index]].hex, active: true })),
  };
  db.studyDays = chapters.map((topic, index) => ({
    id: 'demo-day-' + index, studentId, date: onDay(index - 12), day: getDayName(onDay(index - 12)),
    subject: subjects[index % subjects.length], topic, isTest: index < marks.length - 1 || index === 12 || index === 15,
    status: index > 12 ? 'pending' : index === 9 || index === 11 ? 'incomplete' : 'completed',
    source: 'seed',
  }));
  db.attendanceRecords = db.studyDays.slice(0, 13).map((item, index) => ({
    id: 'demo-attendance-' + index, studentId, date: item.date,
    status: item.status === 'incomplete' ? 'absent' : 'present',
    notes: item.status === 'incomplete' ? 'Catch-up planned' : '',
  }));
  db.tests = [...marks.map(([marksObtained, maxMarks], index) => {
    const day = db.studyDays[index === marks.length - 1 ? 12 : index];
    return {
      id: 'demo-test-' + index, studentId, studyDayId: day.id,
      subject: day.subject, title: day.topic + ' assessment', date: day.date,
      marksObtained, maxMarks, status: 'graded' as const, source: 'manual' as const,
    };
  }), {
    id: 'demo-test-upcoming', studentId, studyDayId: db.studyDays[15].id, subject: db.studyDays[15].subject,
    title: 'Formal letter writing test', date: db.studyDays[15].date, marksObtained: null, maxMarks: 20,
    status: 'pending', source: 'manual',
  }];
  const tasks: [string, number, number, number, boolean, TodoItem['priority']][] = [
    ['Solve five quadratic equations', 0, 0, 0, true, 'High'],
    ['Label ray diagrams for the concave mirror worksheet', 1, 0, 0, false, 'High'],
    ['Review the map for Resources and Development', 2, -2, 0, false, 'Medium'],
    ['Read the next chapter and summarize the main argument', 3, 0, 0, true, 'Medium'],
    ['Practise Hindi grammar exercises', 4, 1, 1, false, 'Medium'],
    ['Create a spreadsheet with conditional formatting', 5, 3, 3, false, 'Low'],
    ['Finish arithmetic progression practice', 0, -2, -2, true, 'Low'],
  ];
  db.todos = tasks.map(([title, subject, due, date, completed, priority], index) => ({
    id: 'demo-task-' + index, studentId, title, subject: subjects[subject], dueDate: onDay(due), date: onDay(date), completed, priority,
  }));
  db.focusSessions = [1800, 1237, 2700, 1439, 2100, 997, 1500].map((durationSeconds, index) => ({
    id: 'demo-focus-' + index, studentId, subject: subjects[index % subjects.length],
    durationMinutes: durationSeconds / 60, durationSeconds, mode: index % 2 ? 'stopwatch' : 'timer',
    completedAt: new Date(onDay(index - 7) + 'T17:15:00').toISOString(),
  }));
  addDemoSyllabus(db);
  return db;
}
