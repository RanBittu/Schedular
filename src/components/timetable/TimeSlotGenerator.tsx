import { useId, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { Button, Card, Input, RequiredMark } from '@/components/ui/Primitives';
import { availableTimeRows, generateTimeRows, periodMinutes } from '@/services/timetable';
import type { TimetableRow } from '@/types/timetable';

export function TimeSlotGenerator({ rows, validateSetup, onGenerate }: {
  rows: TimetableRow[];
  validateSetup: () => boolean;
  onGenerate: (rows: TimetableRow[]) => void;
}) {
  const [start, setStart] = useState('08:00');
  const [end, setEnd] = useState('15:00');
  const [duration, setDuration] = useState('50');
  const [gap, setGap] = useState('10');
  const [includeOverlaps, setIncludeOverlaps] = useState(false);
  const [addedIds, setAddedIds] = useState<string[]>([]);
  const headingId = useId();
  const previewId = useId();

  const durationMinutes = Number(duration);
  const gapMinutes = Number(gap);
  const validRange = Boolean(start && end && periodMinutes({ start, end }) > 0);
  const validDuration = Number.isInteger(durationMinutes) && durationMinutes > 0;
  const validGap = Number.isInteger(gapMinutes) && gapMinutes >= 0;
  const generated = validRange && validDuration && validGap
    ? generateTimeRows({ start, end }, durationMinutes, gapMinutes)
    : [];
  const available = includeOverlaps ? generated : availableTimeRows(generated, rows);
  const skipped = generated.length - available.length;
  const [first] = available;
  const last = available[available.length - 1];
  const added = addedIds.length ? rows.filter(({ id }) => addedIds.includes(id)).length : 0;
  const error = !validRange ? 'Choose an end time later than the start time on the same day.'
    : !validDuration ? 'Enter a slot length of at least 1 whole minute.'
    : !validGap ? 'Enter a gap of 0 or more whole minutes.'
    : !generated.length ? 'The time range is too short for one full slot.' : '';

  return <Card id="timetable-generator" tabIndex={-1} className="flex min-w-0 flex-col border-accent-primary/20 p-4 sm:p-5">
    <section aria-labelledby={headingId} className="flex flex-1 flex-col">
      <div className="flex items-start gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-bg-elevated text-text-primary">
          <CalendarClock aria-hidden="true" size={20} />
        </div>
        <div>
          <h2 id={headingId} className="text-base font-bold">Generate time slots</h2>
          <p className="mt-0.5 text-sm text-text-secondary">Create shared time rows for every day in your timetable.</p>
        </div>
      </div>

      <form className="mt-4 flex flex-1 flex-col gap-4" aria-describedby={previewId} onChange={() => setAddedIds([])} onSubmit={(event) => {
        event.preventDefault();
        if (!available.length || !validateSetup()) return;
        const newRows = available.map((time) => ({ ...time, id: crypto.randomUUID(), slots: {} }));
        onGenerate(newRows);
        setIncludeOverlaps(false);
        setAddedIds(newRows.map(({ id }) => id));
      }}>
        <div className="grid grid-cols-2 gap-3">
          <label className="min-w-0 text-sm font-semibold">Start time<RequiredMark />
            <Input className="mt-1 px-2.5" type="time" required step={60} value={start}
              onChange={(event) => setStart(event.target.value)} />
          </label>
          <label className="min-w-0 text-sm font-semibold">End time<RequiredMark />
            <Input className="mt-1 px-2.5" type="time" required step={60} value={end}
              onChange={(event) => setEnd(event.target.value)} />
          </label>
          <label className="min-w-0 text-sm font-semibold">Slot length <span className="font-normal text-text-secondary">(min)</span><RequiredMark />
            <Input className="mt-1 px-2.5" type="number" required min={1} step={1} inputMode="numeric" value={duration}
              onChange={(event) => setDuration(event.target.value)} />
          </label>
          <label className="min-w-0 text-sm font-semibold">Gap <span className="font-normal text-text-secondary">(min)</span>
            <Input className="mt-1 px-2.5" type="number" min={0} step={1} inputMode="numeric" placeholder="0" value={gap}
              onChange={(event) => setGap(event.target.value)} />
          </label>
        </div>

        {rows.length > 0 && <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={includeOverlaps} onChange={(event) => setIncludeOverlaps(event.target.checked)} />
          Include times that overlap existing rows
        </label>}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <div id={previewId} role="status" className="min-w-0 text-sm tabular-nums">
            {error ? <p className="text-danger-text">{error}</p> : added > 0 && !first ? (
              <p className="font-semibold text-success-text">Added {added} time {added === 1 ? 'row' : 'rows'} to your timetable.</p>
            ) : first ? (
              <>
                <p className="font-semibold">{available.length} {available.length === 1 ? 'slot' : 'slots'} ready to add</p>
                <p className="mt-0.5 text-xs text-text-secondary">
                  {first.start}–{first.end}{last !== first && ' through ' + last.start + '–' + last.end}
                </p>
                {skipped > 0 && <p className="mt-0.5 text-xs text-text-secondary">Skipping {skipped} {skipped === 1 ? 'slot' : 'slots'} that overlap existing rows.</p>}
              </>
            ) : <p className="text-text-secondary">All {generated.length} proposed {generated.length === 1 ? 'slot overlaps' : 'slots overlap'} existing rows.</p>}
          </div>
          <Button className="w-full sm:ml-auto sm:w-auto" type="submit" disabled={!available.length}>
            Generate slots
          </Button>
        </div>
      </form>
    </section>
  </Card>;
}
