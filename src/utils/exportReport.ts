import Papa from 'papaparse';
import { AttendanceRecord, StudentProfile, StudyDayItem, TestRecord } from '@/types/scheduler';
import { calculateTestGrade } from './gradeUtils';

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
  const avgScore =
    gradedTests.length > 0
      ? Math.round(
          gradedTests.reduce(
            (acc, t) => acc + ((t.marksObtained ?? 0) / (t.maxMarks ?? 1)) * 100,
            0
          ) / gradedTests.length
        )
      : 0;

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
        Source: t.source === 'pdf' ? 'PDF Import' : 'Manual',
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

export function exportReportCsv(
  student: StudentProfile,
  studyDays: StudyDayItem[],
  attendanceRecords: AttendanceRecord[],
  tests: TestRecord[]
) {
  const summary = buildAttendanceSummary(student, studyDays, attendanceRecords, tests);
  const testRows = buildTestRows(tests);

  const summaryCsv = Papa.unparse(summary, { escapeFormulae: true });
  const testsCsv = Papa.unparse(testRows, { escapeFormulae: true });
  const combined = `ATTENDANCE & OVERVIEW SUMMARY\n${summaryCsv}\n\nTEST SCORE TRACKER\n${testsCsv}`;

  const blob = new Blob([combined], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = student.name.toLowerCase().replace(/\s+/g, '-');
  link.href = url;
  link.setAttribute('download', `scheduler-report-${safeName}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportReportExcel(
  student: StudentProfile,
  studyDays: StudyDayItem[],
  attendanceRecords: AttendanceRecord[],
  tests: TestRecord[]
) {
  const { utils, writeFileXLSX } = await import('xlsx');
  const workbook = utils.book_new();

  const summarySheet = utils.json_to_sheet(
    buildAttendanceSummary(student, studyDays, attendanceRecords, tests)
  );
  const testSheet = utils.json_to_sheet(buildTestRows(tests));
  const plannerSheet = utils.json_to_sheet(buildPlannerRows(studyDays));

  utils.book_append_sheet(workbook, summarySheet, 'Summary');
  utils.book_append_sheet(workbook, testSheet, 'Test Scores');
  utils.book_append_sheet(workbook, plannerSheet, 'Daily Planner');

  const safeName = student.name.toLowerCase().replace(/\s+/g, '-');
  writeFileXLSX(workbook, `scheduler-report-${safeName}.xlsx`);
}
