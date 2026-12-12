export const revisionCategories = ['Class 9', 'Class 10', 'Class 11', 'Class 12', 'JEE', 'NEET', 'CUET', 'Olympiad', 'Custom'] as const;

export type RevisionCategory = typeof revisionCategories[number];
export type RevisionScope = 'full' | 'selective';
export type RevisionConfidence = 'review' | 'moderate' | 'ready';
export type RevisionRound = 'r1' | 'r2' | 'r3';

export interface RevisionPlan {
  id: string;
  studentId: string;
  name: string;
  category: RevisionCategory;
  scope: RevisionScope;
  startDate: string;
  endDate: string;
  subjectExamDates: Record<string, string>;
  archived: boolean;
}

export interface RevisionItem {
  id: string;
  planId: string;
  parentId?: string;
  subject: string;
  title: string;
  sourceKey: string;
  position: number;
  selected: boolean;
  r1?: boolean;
  r2?: boolean;
  r3?: boolean;
  confidence?: RevisionConfidence;
  targetDate?: string;
}

export interface RevisionLink {
  planId: string;
  chapterId: string;
}
