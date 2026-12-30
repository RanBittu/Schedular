import { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button, Input, Modal, Select } from '@/components/ui/Primitives';
import { schedulerAi } from '@/services/schedulerAi';
import { timetableDays } from '@/services/timetable';
import { useScheduler } from '@/store/SchedulerContext';
import type { TimetableRow, TimetableSchedule, Weekday } from '@/types/timetable';
import { plainText } from '@/utils/plainText';
import { useAiWorkspace } from './AiDrafts';

export function AiTimetable({ schedule }: { schedule: TimetableSchedule }) {
  const { available, key } = useAiWorkspace();
  const [opened, setOpened] = useState('');
  if (!available) return null;
  return <>
    <Button size="sm" variant="outline" onClick={() => setOpened(key)}><Sparkles size={15} />Import with AI</Button>
    {opened === key && <ImportDialog schedule={schedule} close={() => setOpened('')} />}
  </>;
}

function ImportDialog({ schedule, close }: { schedule: TimetableSchedule; close: () => void }) {
  const { client, message } = useAiWorkspace();
  const { categories, updateTimetable, useCase, activeStudent } = useScheduler();
  const [file, setFile] = useState<File>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [replace, setReplace] = useState(false);
  const [days, setDays] = useState<Weekday[]>([]);
  const [rows, setRows] = useState<TimetableRow[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const request = useRef<AbortController>();
  const baseline = useRef(JSON.stringify(schedule));
  useEffect(() => () => request.current?.abort(), []);

  const extract = async () => {
    if (!file) return;
    setError('');
    setBusy(true);
    request.current = new AbortController();
    try {
      const result = await schedulerAi(client, 'timetable', file, request.current.signal);
      const preview = result.rows.filter(row => row.slots.length).map(({ start, end, slots }) => {
        const row: TimetableRow = { id: crypto.randomUUID(), start, end, slots: {} };
        for (const slot of slots) {
          const category = categories.find(item => item.active && item.name.toLowerCase() === slot.label.toLowerCase());
          const label = category?.name ?? plainText(slot.label);
          row.slots[slot.day] = { subjectId: category?.id, label, topic: plainText(slot.topic),
            activityLabel: category ? undefined : label, notes: '', color: 'sage' };
        }
        return row;
      });
      if (!preview.length) throw new Error('No occupied rows found. Try a clearer file.');
      setDays(result.days);
      setRows(preview);
      setSelected(preview.map(row => row.id));
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  };
  const apply = () => {
    const imported = rows.filter(row => selected.includes(row.id));
    updateTimetable(previous => {
      if (JSON.stringify(previous) !== baseline.current) return previous;
      const existingDays = previous.days?.length || previous.rows.length || previous.includeSunday !== undefined
        ? timetableDays(previous) : [];
      return { ...previous, presetId: undefined,
        academicSession: previous.academicSession || (useCase === 'study' ? activeStudent.batch : undefined),
        days: replace ? days : [...new Set([...existingDays, ...days])],
        rows: replace ? imported : [...previous.rows, ...imported] };
    }, 'Timetable imported');
    close();
  };
  const stale = baseline.current !== JSON.stringify(schedule);
  return <Modal open title="Import timetable" maxWidthClass="max-w-3xl" onClose={close}
    footer={<div className="flex flex-wrap justify-end gap-2">
      <Button variant="outline" onClick={close}>Cancel</Button>
      {rows.length ? <Button disabled={stale || !selected.length} onClick={apply}>Apply ({selected.length})</Button>
        : <Button disabled={!file || busy || !!message} onClick={extract}>{busy ? 'Reading…' : 'Preview'}</Button>}
    </div>}>
    <div className="space-y-3 text-sm">
      <label>PDF, PNG, JPEG or WebP up to 20 MB. Remove personal details before sending the file to AI.
        <Input type="file" disabled={busy} accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={event => {
          setFile(event.target.files?.[0]); setRows([]); setError(''); setReplace(false);
        }} />
      </label>
      {rows.length > 0 && <>
        <Select aria-label="Import mode" value={replace ? 'replace' : 'merge'} onChange={event => setReplace(event.target.value === 'replace')}>
          <option value="merge">Merge · keep current rows</option>
          <option value="replace">Replace · remove {schedule.rows.length} current rows</option>
        </Select>
        <p>{replace ? 'Only the selected rows and imported weekdays will remain.' : 'Selected rows are added separately, even when times overlap. Deselect duplicates.'}</p>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead><tr><th className="p-2">Include</th>{days.map(day => <th key={day} className="p-2">{day}</th>)}</tr></thead>
            <tbody>{rows.map(row => <tr key={row.id} className="border-t border-border-subtle">
              <th className="p-2"><label className="flex items-center gap-2 whitespace-nowrap">
                <input className="size-5" type="checkbox" checked={selected.includes(row.id)}
                  onChange={event => setSelected(event.target.checked ? [...selected, row.id] : selected.filter(id => id !== row.id))} />
                {row.start}–{row.end}</label></th>
              {days.map(day => {
                const slot = row.slots[day];
                return <td className="min-w-32 break-words p-2 [overflow-wrap:anywhere]" key={day}>
                  {slot ? <><strong>{slot.label}</strong><div>{slot.topic}</div></> : '—'}</td>;
              })}
            </tr>)}</tbody>
          </table>
        </div>
      </>}
      {stale && <p role="alert">The timetable changed. Close and reopen the import to review it again.</p>}
      {(error || (!rows.length && message)) && <p role="alert" className="text-danger-text">{message || error}</p>}
    </div>
  </Modal>;
}
