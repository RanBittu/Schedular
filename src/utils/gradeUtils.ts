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

export function calculateAveragePercentage(tests: TestRecord[]): number {
  const graded = tests.filter(
    (t) => t.status === 'graded' && t.marksObtained !== null && t.maxMarks && t.maxMarks > 0
  );
  if (graded.length === 0) return 0;
  return Math.round(
    graded.reduce((acc, t) => acc + ((t.marksObtained ?? 0) / (t.maxMarks ?? 1)) * 100, 0) / graded.length
  );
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
