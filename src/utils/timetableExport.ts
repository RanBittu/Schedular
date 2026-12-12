import type { CellObject, SheetData } from 'write-excel-file/universal';
import Papa from 'papaparse';
import { downloadBlob } from '@/utils/download';
import { spreadsheetText } from './exportCells';
import { timetableExportData } from './timetableExportData';
import type { StudentProfile, SubjectCategory } from '@/types/scheduler';
import type { TimetableMode, TimetableSchedule } from '@/types/timetable';

export type ExportFormat = 'PDF' | 'XLSX' | 'CSV';
type ReportCell = string | number;

function downloadCsv(filename: string, rows: (ReportCell | null | undefined)[][]) {
  const csv = Papa.unparse(rows.map((row) => row.map((value) => typeof value === 'string' ? spreadsheetText(value) : value)));
  downloadBlob(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }), filename + '.csv');
}

export async function downloadTimetable(
  format: ExportFormat, timetable: TimetableSchedule, profile: StudentProfile,
  categories: SubjectCategory[], mode: TimetableMode,
) {
  const data = timetableExportData(timetable, profile, categories, mode);
  const { title, metadata, filename, days, grid, summary, labels } = data;

  if (format === 'PDF') {
    const { exportTimetablePdf } = await import('./timetablePdf');
    exportTimetablePdf(data);
    return;
  }

  if (format === 'CSV') {
    downloadCsv(filename, [
      [title], ...metadata.map((line) => [line]), [],
      ['Day', 'Start Time', 'End Time', 'Duration (Mins)', ...data.headings],
      ...data.records, [], ['Summary', labels.group, 'Slots', 'Total Minutes', 'Total Hours', 'Share (%)'],
      ...summary.map(({ section, label, periods, minutes, share }) => [section, label, periods, minutes, minutes / 60, share]),
    ]);
    return;
  }

  const { default: writeExcelFile } = await import('write-excel-file/universal');
  const weekly = sheetData('Timetable Studio', title, ['Time slot', ...days], grid.map((row) => [
    cell(row.time, '#FAEDCD', { fontWeight: 'bold' }),
    ...row.cells.map((slot) => slot
      ? cell(slot.lines.filter(({ value }) => value).map(({ heading, value }) =>
        heading + ' · ' + spreadsheetText(value)).join('\n'), slot.fill)
      : cell('', '#FEFAE0')),
  ]), metadata, data.headings);
  const hours = sheetData('Allocation Summary', labels.summary, ['Breakdown', labels.group, 'Slots', 'Minutes', 'Hours', 'Share'],
    summary.map(({ section, label, periods, minutes, share }, index) => {
      const fill = index % 2 ? '#E9EDC9' : '#FEFAE0';
      return [
        cell(section, fill), cell(spreadsheetText(label), fill, { fontWeight: 'bold' }),
        cell(periods ?? '', fill), cell(minutes, fill), cell(minutes / 60, fill, { format: '0.00' }),
        cell(share / 100, fill, { format: '0%' }),
      ];
    }), metadata);
  const workbook = await writeExcelFile([{ ...weekly, stickyColumnsCount: 1 }, hours], { fontFamily: 'Calibri', fontSize: 11 }).toBlob();
  downloadBlob(workbook, filename + '.xlsx');
}

const cell = (value: string | number, backgroundColor: string, style?: CellObject): CellObject => ({
  value, backgroundColor, textColor: '#2B2D26', borderColor: '#DED9C6', borderStyle: 'thin',
  alignVertical: 'top', wrap: true, indent: 1, ...style,
});
const sheetData = (sheet: string, title: string, headings: string[], values: CellObject[][], metadata: string[], fields: string[] = []) => {
  const columns = headings.map((heading, index) => ({
    width: values.reduce((width, row) => {
      const value = row[index].value;
      const longest = typeof value === 'string' ? Math.max(...value.split('\n').map((line) => line.length)) : 0;
      return Math.min(36, Math.max(width, longest + 4));
    }, Math.max(17, heading.length + 4)),
  }));
  const details = [...metadata.map(spreadsheetText), ...fields].join('   |   ');
  const detailWidth = columns.reduce((total, column) => total + column.width, 0) - 6;
  const detailHeight = Math.max(31, 12 + Math.ceil(details.length / detailWidth) * 15);
  const span = Array<null>(headings.length - 1).fill(null);
  const data: SheetData = [
    [cell(title, '#3A422E', { fontSize: 18, fontWeight: 'bold', textColor: '#FEFAE0', height: 31, alignVertical: 'center', columnSpan: headings.length }), ...span],
    [cell(details, '#FAEDCD', { height: detailHeight, alignVertical: 'center', columnSpan: headings.length }), ...span],
    headings.map((heading) => cell(heading, '#CCD5AE', { fontWeight: 'bold', height: 23, alignVertical: 'center' })),
    ...values.map((row) => {
      const lines = row.map(({ value }, index) => typeof value === 'string' ? value.split('\n').reduce((total, line) =>
        total + Math.max(1, Math.ceil(line.length / (columns[index].width - 5))), 0) : 1);
      return row.map((entry) => ({ ...entry, height: Math.min(409, 12 + Math.max(...lines) * 15) }));
    }),
  ];
  return { data, sheet, columns, stickyRowsCount: 3, showGridLines: false, orientation: 'landscape' as const };
};

export async function downloadChecklist(format: ExportFormat, report: {
  title: string; filename: string; metadata: string[]; columns: string[]; rows: ReportCell[][]; columnWeights?: number[];
}) {
  const { title, filename, metadata, columns, rows } = report;
  if (format === 'PDF') {
    const { exportTimetablePdf } = await import('./timetablePdf');
    exportTimetablePdf({ ...report, rows: rows.map((row) => row.map(String)) });
    return;
  }
  if (format === 'CSV') {
    downloadCsv(filename, [[title], ...metadata.map((line) => [line]), [], columns, ...rows]);
    return;
  }
  const { default: writeExcelFile } = await import('write-excel-file/universal');
  const sheet = sheetData(title, title, columns, rows.map((row, index) => row.map((value) =>
    cell(typeof value === 'string' ? spreadsheetText(value) : value, index % 2 ? '#E9EDC9' : '#FEFAE0'))), metadata);
  const workbook = await writeExcelFile([sheet], { fontFamily: 'Calibri', fontSize: 11 }).toBlob();
  downloadBlob(workbook, filename + '.xlsx');
}
