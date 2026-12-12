import Papa from 'papaparse';
import type { SheetData } from 'write-excel-file/universal';
import { spreadsheetText } from './exportCells';
import { AttendanceRecord, StudentProfile, StudyDayItem, TestRecord } from '@/types/scheduler';
import { calculateAveragePercentage, calculateTestGrade } from './gradeUtils';
import { downloadBlob } from './download';

function buildAttendanceSummary(
  student: StudentProfile,
  studyDays: StudyDayItem[],
  attendanceRecords: AttendanceRecord[],
  tests: TestRecord[]
) {
  const totalPlanned = studyDays.filter((d) => d.status !== 'holiday').length;
  const completedCount = studyDays.filter((d) => d.status === 'completed').length;
  const incompleteCount = studyDays.filter((d) => d.status === 'incomplete').length;
  const holidayStudyCount = studyDays.filter((d) => d.status === 'holiday').length;

  const presentCount = attendanceRecords.filter((a) => a.status === 'present').length;
  const absentCount = attendanceRecords.filter((a) => a.status === 'absent').length;
  const markedTotal = presentCount + absentCount;
  const attendancePct = markedTotal > 0 ? Math.round((presentCount / markedTotal) * 100) : 0;

  const gradedTests = tests.filter((t) => t.status === 'graded' && t.marksObtained !== null && t.maxMarks);
  const notConductedTests = tests.filter((t) => t.status === 'not_conducted').length;
  const avgScore = calculateAveragePercentage(tests);

  return [
    { Metric: 'Student Name', Value: student.name },
    { Metric: 'Grade / Class', Value: student.grade },
    { Metric: 'Total Planned Sessions', Value: totalPlanned },
    { Metric: 'Completed Topics', Value: completedCount },
    { Metric: 'Incomplete Topics', Value: incompleteCount },
    { Metric: 'Holiday Entries', Value: holidayStudyCount },
    { Metric: 'Attendance: Days Present', Value: presentCount },
    { Metric: 'Attendance: Days Absent', Value: absentCount },
    { Metric: 'Attendance Rate (%)', Value: `${attendancePct}%` },
    { Metric: 'Total Logged Tests', Value: tests.length },
    { Metric: 'Graded Tests', Value: gradedTests.length },
    { Metric: 'Not Conducted Tests', Value: notConductedTests },
    { Metric: 'Average Test Score (%)', Value: `${avgScore}%` },
  ];
}

const TEST_STATUS_LABELS: Record<TestRecord['status'], string> = {
  graded: 'Graded',
  not_conducted: 'Not Conducted',
  missed: 'Missed / Absent',
  holiday: 'Holiday / Not Conducted',
  pending: 'Pending Score',
};

function buildTestRows(tests: TestRecord[]) {
  return [...tests]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((t) => {
      const grade = calculateTestGrade(t.marksObtained, t.maxMarks);
      return {
        Date: t.date,
        'Test Title': t.title,
        Subject: t.subject,
        Status: TEST_STATUS_LABELS[t.status] ?? 'Pending Score',
        'Marks Obtained': t.marksObtained ?? '-',
        'Max Marks': t.maxMarks ?? '-',
        'Percentage (%)': grade ? `${grade.percentage}%` : '-',
        Grade: grade ? grade.letter : '-',
        Notes: t.notes ?? '',
      };
    });
}

function buildPlannerRows(studyDays: StudyDayItem[]) {
  return [...studyDays]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({
      Date: d.date,
      Day: d.day,
      Subject: d.subject,
      'Chapter / Topic': d.topic,
      'Test Day': d.isTest ? 'Yes' : 'No',
      Status: d.status.toUpperCase(),
      'Catch-Up Status':
        d.status === 'incomplete'
          ? d.catchUpCompleted
            ? 'Caught Up'
            : 'Needs Catch-Up'
          : '-',
    }));
}

function safeReportRows(rows: Record<string, string | number>[]) {
  return rows.map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) =>
    [key, typeof value === 'string' ? spreadsheetText(value) : value])));
}

function reportFilename(name: string) {
  const safeName = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'student';
  return 'scheduler-report-' + safeName;
}

export function exportReportCsv(
  student: StudentProfile,
  studyDays: StudyDayItem[],
  attendanceRecords: AttendanceRecord[],
  tests: TestRecord[]
) {
  const summary = buildAttendanceSummary(student, studyDays, attendanceRecords, tests);
  const testRows = buildTestRows(tests);

  const summaryCsv = Papa.unparse(safeReportRows(summary));
  const testsCsv = Papa.unparse(safeReportRows(testRows));
  const combined = `ATTENDANCE & OVERVIEW SUMMARY\n${summaryCsv}\n\nTEST SCORE TRACKER\n${testsCsv}`;

  const blob = new Blob(['\uFEFF', combined], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, reportFilename(student.name) + '.csv');
}

export async function exportReportExcel(
  student: StudentProfile,
  studyDays: StudyDayItem[],
  attendanceRecords: AttendanceRecord[],
  tests: TestRecord[]
) {
  const { default: writeExcelFile } = await import('write-excel-file/universal');
  const sheet = (name: string, rows: Record<string, string | number>[]) => ({
    sheet: name,
    data: rows.length ? [
      Object.keys(rows[0]).map((value) => ({ value, fontWeight: 'bold', backgroundColor: '#CCD5AE' })),
      ...safeReportRows(rows).map((row) => Object.values(row)),
    ] as SheetData : [],
    stickyRowsCount: 1,
  });
  const workbook = await writeExcelFile([
    sheet('Summary', buildAttendanceSummary(student, studyDays, attendanceRecords, tests)),
    sheet('Test Scores', buildTestRows(tests)),
    sheet('Daily Planner', buildPlannerRows(studyDays)),
  ]).toBlob();
  downloadBlob(workbook, reportFilename(student.name) + '.xlsx');
}
