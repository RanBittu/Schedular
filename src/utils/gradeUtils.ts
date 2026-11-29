import { TestRecord } from '@/types/scheduler';

interface GradeInfo {
  percentage: number;
  letter: string;
  tone: 'sage' | 'olive' | 'bronze' | 'terracotta';
}

export function calculateTestGrade(
  marksObtained: number | null,
  maxMarks: number | null
): GradeInfo | null {
  if (marksObtained === null || maxMarks === null || maxMarks <= 0) {
    return null;
  }
  const pct = Math.round((marksObtained / maxMarks) * 100);
  if (pct >= 90) return { percentage: pct, letter: 'A+', tone: 'sage' };
  if (pct >= 80) return { percentage: pct, letter: 'A', tone: 'sage' };
  if (pct >= 70) return { percentage: pct, letter: 'B+', tone: 'olive' };
  if (pct >= 60) return { percentage: pct, letter: 'B', tone: 'bronze' };
  if (pct >= 50) return { percentage: pct, letter: 'C', tone: 'bronze' };
  return { percentage: pct, letter: 'Needs Focus', tone: 'terracotta' };
}

interface WeakSubjectSummary {
  subject: string;
  averagePct: number;
  testCount: number;
}

/**
 * Finds the subject with the lowest average score across graded tests.
 */
export function detectWeakestSubject(tests: TestRecord[]): WeakSubjectSummary | null {
  const graded = tests.filter(
    (t) => t.status === 'graded' && t.marksObtained !== null && t.maxMarks && t.maxMarks > 0
  );
  if (graded.length === 0) return null;

  const grouped = new Map<string, number[]>();
  for (const test of graded) {
    const pct = ((test.marksObtained ?? 0) / (test.maxMarks ?? 1)) * 100;
    const list = grouped.get(test.subject) ?? [];
    list.push(pct);
    grouped.set(test.subject, list);
  }

  let weakest: WeakSubjectSummary | null = null;
  for (const [subject, scores] of grouped.entries()) {
    const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    if (!weakest || avg < weakest.averagePct) {
      weakest = { subject, averagePct: avg, testCount: scores.length };
    }
  }
  return weakest;
}

export const STANDARD_SUBJECTS = [
  'Maths',
  'Science',
  'Social Science',
  'English',
  'Hindi',
  'Physics',
  'Chemistry',
  'Biology',
  'Computer Science',
  'IT-402',
  'History',
  'Geography',
  'Economics',
  'Sanskrit',
  'General',
] as const;

const SUBJECT_COLOR_MAP: Record<string, { bg: string; text: string; dot: string }> = {
  Maths: { bg: 'bg-[#E9EDC9]', text: 'text-[#3A422E]', dot: '#6B8E4E' },
  Science: { bg: 'bg-[#CCD5AE]/55', text: 'text-[#2B2D26]', dot: '#5F6B4E' },
  'Social Science': { bg: 'bg-[#FAEDCD]', text: 'text-[#6B4E2E]', dot: '#D4A373' },
  English: { bg: 'bg-[#E9EDC9]/75', text: 'text-[#4A523B]', dot: '#8D9968' },
  Hindi: { bg: 'bg-[#F5DFCA]', text: 'text-[#7A4A2A]', dot: '#C88D55' },
  Physics: { bg: 'bg-[#DDE5C3]', text: 'text-[#2F3B24]', dot: '#536A3E' },
  Chemistry: { bg: 'bg-[#F3E3CE]', text: 'text-[#6F4C28]', dot: '#C0834A' },
  Biology: { bg: 'bg-[#D6E2C5]', text: 'text-[#2B3D24]', dot: '#4D7242' },
  'Computer Science': { bg: 'bg-[#E5E0CC]', text: 'text-[#3C3828]', dot: '#7C7250' },
  'IT-402': { bg: 'bg-[#E5E0CC]', text: 'text-[#3C3828]', dot: '#7C7250' },
  History: { bg: 'bg-[#F5DFCA]', text: 'text-[#7A4A2A]', dot: '#B97845' },
  Geography: { bg: 'bg-[#DCE6CE]', text: 'text-[#324228]', dot: '#617F4E' },
  Economics: { bg: 'bg-[#FAEDCD]', text: 'text-[#6B4E2E]', dot: '#C5935A' },
  Sanskrit: { bg: 'bg-[#F3E3CE]', text: 'text-[#6F4C28]', dot: '#B67B48' },
  General: { bg: 'bg-[#F3EFE0]', text: 'text-[#4A4E3F]', dot: '#6B705C' },
};

export function getSubjectBadgeStyle(subject: string, color?: string) {
  const style = Object.prototype.hasOwnProperty.call(SUBJECT_COLOR_MAP, subject) ? SUBJECT_COLOR_MAP[subject] : {
    bg: 'bg-[#FAEDCD]',
    text: 'text-[#2B2D26]',
    dot: '#D4A373',
  };
  return { ...style, dot: color ?? style.dot };
}
