export type SyllabusStage = 'not-started' | 'in-progress' | 'completed' | 'needs-revision';

export interface SyllabusLink {
  chapterId: string;
  topicId?: string;
}

export interface SyllabusTopic {
  id: string;
  title: string;
  completed: boolean;
}

export interface SyllabusChapter {
  id: string;
  subject: string;
  section?: string;
  number: string;
  title: string;
  completed: boolean;
  stage: SyllabusStage;
  revisions: number;
  topics: SyllabusTopic[];
  presetId?: string;
}

export interface Syllabus {
  chapters: SyllabusChapter[];
  revisionThreshold: number;
  presetId?: string;
}
