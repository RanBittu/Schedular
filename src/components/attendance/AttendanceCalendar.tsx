import { Check, ChevronLeft, ChevronRight, Clock, Palmtree, X } from 'lucide-react';
import { Button } from '@/components/ui/Primitives';
import type { AttendanceStatus } from '@/types/scheduler';
import { formatDisplayDate, toIsoDate } from '@/utils/dateUtils';

export type AttendanceDay = {
  date: string;
  day: string;
  status: AttendanceStatus | null;
  notes: string;
  sessionCount: number;
  subjects: string[];
};

const icons = { present: Check, absent: X, holiday: Palmtree, unmarked: Clock };

export function AttendanceCalendar({ month, today, rows, matches, labels, selected, onMonth, onDay, clearFilters }: {
  month: string;
  today: string;
  rows: AttendanceDay[];
  matches: AttendanceDay[];
  labels: Record<keyof typeof icons, string>;
  selected: Set<string> | null;
  onMonth: (date: string) => void;
  onDay: (row: AttendanceDay, range: boolean) => void;
  clearFilters: () => void;
}) {
  const first = new Date(`${month}-01T12:00:00`);
  const offset = (first.getDay() + 6) % 7;
  const visible = new Set(matches.map(row => row.date));
  const move = (delta: number) => {
    const next = new Date(first);
    next.setMonth(next.getMonth() + delta);
    onMonth(toIsoDate(next).padStart(10, '0'));
  };

  return <div className="space-y-3 p-2 sm:p-4">
    <div className="flex items-center justify-between gap-1">
      <Button variant="outline" size="sm" aria-label="Previous month" disabled={month === '0001-01'} onClick={() => move(-1)}><ChevronLeft size={17} /></Button>
      <h3 aria-live="polite" className="text-sm font-bold sm:text-lg">{first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h3>
      <Button variant="ghost" size="sm" className="ml-auto px-1.5" onClick={() => onMonth(today)}>Today</Button>
      <Button variant="outline" size="sm" aria-label="Next month" disabled={month === '9999-12'} onClick={() => move(1)}><ChevronRight size={17} /></Button>
    </div>
    <div className="grid grid-cols-7 gap-1 sm:gap-2">
      {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(day =>
        <span key={day} className="text-center text-[11px] font-bold text-text-secondary">{day}</span>)}
      {rows.map(row => {
        const day = Number(row.date.slice(-2));
        const index = offset + day - 1;
        const position = { gridColumn: index % 7 + 1, gridRow: Math.floor(index / 7) + 2 };
        if (!visible.has(row.date)) {
          return <span key={row.date} style={position} aria-hidden="true"
            className="attendance-day opacity-40">{day}</span>;
        }
        const status = row.status ?? 'unmarked';
        const Icon = icons[status];
        const detail = [formatDisplayDate(row.date), row.day, labels[status], ...row.subjects, row.notes].filter(Boolean).join(' · ');
        return <button type="button" key={row.date} aria-label={detail} title={detail}
          aria-current={row.date === today ? 'date' : undefined} aria-pressed={selected?.has(row.date)}
          style={position}
          className="attendance-day" data-status={status}
          onClick={event => onDay(row, event.shiftKey)}>
          <span className="font-bold">{day}</span>
          <span className="flex items-center gap-1 text-xs font-semibold"><Icon size={15} /><span className="attendance-day-label">{labels[status]}</span></span>
          {row.notes && <span aria-hidden className="absolute right-1 top-1 size-1.5 rounded-full bg-current" />}
        </button>;
      })}
    </div>
    {!matches.length && <div className="text-center text-sm">No matching dates this month. <Button variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button></div>}
    <div className="flex flex-wrap justify-center gap-2 text-xs font-semibold">
      {Object.entries(icons).map(([key, Icon]) => <span key={key} className="attendance-key" data-status={key}>
        <Icon size={14} />{labels[key as keyof typeof icons]}
      </span>)}
    </div>
  </div>;
}
