import type { AttendanceRecord } from '@/types/scheduler';
import { formatShortDate, getWeekDates, shiftIsoDate, toIsoDate } from '@/utils/dateUtils';

export type AttendanceStatisticsPeriod = 'weekly' | 'monthly';

function firstWeekOfYear(year: number) {
  // ISO week 1 always contains January 4.
  const januaryFourth = new Date(2000, 0, 4, 12);
  januaryFourth.setFullYear(year);
  return getWeekDates(januaryFourth)[0].padStart(10, '0');
}

export function attendancePeriodYear(period: AttendanceStatisticsPeriod, date: string) {
  // The Thursday of a Monday–Sunday week determines its ISO week-year.
  const yearDate = period === 'weekly' ? getWeekDates(new Date(`${date}T12:00:00`))[3] : date;
  return Number(yearDate.split('-')[0]);
}

const monthName = new Intl.DateTimeFormat('en-US', { month: 'long' });

export function attendancePeriodOptions(period: AttendanceStatisticsPeriod, year: number) {
  if (period === 'monthly') {
    return Array.from({ length: 12 }, (_, index) => {
      const date = `${String(year).padStart(4, '0')}-${String(index + 1).padStart(2, '0')}-01`;
      return { date, label: monthName.format(new Date(`${date}T12:00:00`)) };
    });
  }

  const options = [];
  const lastWeek = firstWeekOfYear(year + 1);
  for (let date = firstWeekOfYear(year); date !== lastWeek && options.length < 53; date = shiftIsoDate(date, 7).padStart(10, '0')) {
    const sunday = shiftIsoDate(date, 6).padStart(10, '0');
    options.push({ date, label: `Week ${options.length + 1} · ${formatShortDate(date)} – ${formatShortDate(sunday)}` });
  }
  return options;
}

export function attendanceStatistics(records: AttendanceRecord[], period: AttendanceStatisticsPeriod, date: string) {
  const start = period === 'weekly' ? getWeekDates(new Date(`${date}T12:00:00`))[0].padStart(10, '0') : date.slice(0, 7) + '-01';
  const lastDay = new Date(`${start}T12:00:00`);
  if (period === 'weekly') lastDay.setDate(lastDay.getDate() + 6);
  else lastDay.setMonth(lastDay.getMonth() + 1, 0);
  const end = toIsoDate(lastDay).padStart(10, '0');
  const counts = { present: 0, absent: 0, holiday: 0 };
  for (const record of records) {
    if (record.date < start || record.date > end) continue;
    counts[record.status] += 1;
  }
  const workingDays = counts.present + counts.absent;
  return { ...counts, workingDays, rate: workingDays > 0 ? Math.round(100 * counts.present / workingDays) : null, start, end };
}
