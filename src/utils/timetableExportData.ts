import { periodMinutes, slotLabel, timetableColor, timetableDays, timetableRows } from '@/services/timetable';
import { timetableKind, timetableMetrics, timetableModes } from '@/services/timetableModes';
import type { StudentProfile, SubjectCategory } from '@/types/scheduler';
import type { TimetableMode, TimetableSchedule, TimetableSlot } from '@/types/timetable';
import { toIsoDate } from './dateUtils';
import { plainText } from './plainText';

export function timetableExportData(timetable: TimetableSchedule, profile: StudentProfile, categories: SubjectCategory[], mode: TimetableMode) {
  const labels = timetableModes[mode];
  const date = toIsoDate(new Date());
  const personal = mode === 'personal';
  const academic = mode === 'study';
  const title = 'Timetable Studio';
  const profileInfo = [profile.name, academic ? profile.grade : undefined].map((value) => plainText(value ?? '')).filter(Boolean).join(' · ');
  const period = plainText(timetable.academicSession || (academic ? profile.batch ?? '' : ''));
  const headings = personal
    ? [labels.group, labels.topic, 'Priority Level', labels.notes]
    : [labels.group, labels.topic, labels.notes, labels.kind];
  const metadata = [labels.subtitle + ' · ' + labels.modeLabel,
    profileInfo, period && labels.period + ' · ' + period, 'Exported ' + date].filter(Boolean);
  const values = (slot: TimetableSlot) => (personal
    ? [timetableKind(slot, mode), slot.topic, slot.priority ?? '', slot.notes]
    : [slotLabel(slot, categories), [slot.topic, slot.activityLabel].filter(Boolean).join(' · '), slot.notes, timetableKind(slot, mode)]).map((value) => plainText(value ?? ''));
  const days = timetableDays(timetable);
  const rows = timetableRows(timetable);
  const records = days.flatMap((day) => rows.flatMap((row) => {
    const slot = row.slots[day];
    return slot ? [[day, row.start, row.end, periodMinutes(row), ...values(slot)]] : [];
  }));
  const grid = rows.map((row) => ({
    time: row.start + ' – ' + row.end + '\n' + periodMinutes(row) + ' min',
    cells: days.map((day) => {
      const slot = row.slots[day];
      return slot ? {
        fill: timetableColor(slot.color),
        lines: values(slot).map((value, index) => ({ heading: headings[index], value })),
      } : undefined;
    }),
  }));
  const { allocation, breakdown } = timetableMetrics(timetable, mode, categories);
  const summary = [
    ...allocation.map((item) => ({ ...item, section: labels.summary })),
    ...breakdown.map((item) => ({ ...item, periods: null, section: labels.breakdown })),
  ];
  return { title, metadata, filename: 'timetable-studio-' + mode + '-' + date, headings, days, grid, records, summary, labels };
}
