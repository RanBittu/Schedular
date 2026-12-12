import { openSearchSection, useSearchRequest } from '@/components/layout/searchNavigation';
import { useId, useRef, useState, type CSSProperties } from 'react';
import { BookmarkPlus, CalendarDays, CalendarRange, Copy, Download, Layers, Pencil, Plus, RotateCcw, Settings2, Trash2 } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { RequiredMark, Button, Card, Input, Modal, Select } from '@/components/ui/Primitives';
import { StatisticsPeriodPicker } from '@/components/ui/StatisticsPeriodPicker';
import { availableTimeRows, overlappingTimeRow, periodMinutes, slotLabel, timetableColor, timetableDays, timetableRows, weekPresets } from '@/services/timetable';
import { applyTimetablePreset, editTimetablePreset, removeTimetablePreset, saveTimetablePreset, timetableFor, timetableKind, timetableMetrics, timetableModeFor, timetableModes } from '@/services/timetableModes';
import { plainText, stripTextControls } from '@/utils/plainText';
import { cn } from '@/utils/cn';
import { formatDisplayDate, getDayName } from '@/utils/dateUtils';
import type { TimetableRow, TimetableSlot, Weekday } from '@/types/timetable';
import { CustomPresetEditor, SlotEditor, TimeEditor, WeekEditor } from './TimetableEditors';
import { TimeSlotGenerator } from './TimeSlotGenerator';

type Editing = { kind: 'time'; id?: string } | { kind: 'slot'; id: string; day: Weekday }
  | { kind: 'preset'; preset: { id: string; label: string } } | { kind: 'save-preset' } | { kind: 'manage-presets' }
  | { kind: 'edit-preset' | 'remove-preset'; presetId: string }
  | { kind: 'week' } | { kind: 'remove'; id: string } | { kind: 'clear' } | { kind: 'duplicate'; source: Weekday; confirmAll?: boolean };

const statisticsPeriods = [{ value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }] as const;

export default function TimetableView() {
  const { activeStudent, categories, updateTimetable, cloudStatus, useCase, plannerModes, workspaceLabels, today, syllabus, isViewAvailable } = useScheduler();
  const mode = timetableModeFor(useCase);
  const labels = timetableModes[mode];
  const timetable = timetableFor(activeStudent.timetable, mode);
  const period = timetable.academicSession ?? '';
  const sessionYear = new Date().getFullYear();
  const days = timetableDays(timetable);
  const hasWeek = Boolean(timetable.days?.length || timetable.includeSunday !== undefined || timetable.rows.length);
  const matchingPreset = Object.entries(weekPresets).find(([, preset]) =>
    preset.length === days.length && preset.every((day, index) => day === days[index]),
  )?.[0];
  const weekPreset = hasWeek ? matchingPreset ?? 'custom' : '';
  const rows = timetableRows(timetable);
  const customPresets = Object.entries(timetable.customPresets ?? {}).map(([id, { label }]) => ({ id, label }));
  const presets = [...labels.presets, ...customPresets];
  const appliedPreset = presets.find(({ id }) => id === timetable.presetId);
  const [statisticsPeriod, setStatisticsPeriod] = useState<'daily' | 'weekly'>('weekly');
  const [selectedStatisticsDay, setStatisticsDay] = useState<Weekday>();
  const statisticsDay = days.find((weekday) => weekday === selectedStatisticsDay)
    ?? days.find((weekday) => weekday === getDayName(today)) ?? days[0];
  const dailyStatistics = statisticsPeriod === 'daily';
  const { allocation, breakdown } = timetableMetrics(timetable, mode, categories, dailyStatistics ? statisticsDay : undefined);
  const invalidRows = new Set(rows.filter((row) => !(periodMinutes(row) > 0) || overlappingTimeRow(rows, row, row.id)).map(({ id }) => id));
  const [selectedDay, setSelectedDay] = useState<Weekday>('Monday');
  const day = days.includes(selectedDay) ? selectedDay : days[0];
  const [openedDate, setOpenedDate] = useState<string>();
  const openedDay = openedDate ? getDayName(openedDate) : undefined;
  const [destination, setDestination] = useState<Weekday>('Tuesday');
  const [editing, setEditing] = useState<Editing>();
  const copyDays = days.filter((weekday) => rows.some((row) => row.slots[weekday]));
  const copySource = editing?.kind === 'duplicate' ? editing.source : undefined;
  const copyTargets = days.filter((weekday) => weekday !== copySource);
  const copyTo = copyTargets.includes(destination) ? destination : copyTargets[0];
  const [exporting, setExporting] = useState<string>();
  const [error, setError] = useState('');
  const presetSelectId = useId();
  const setupForm = useRef<HTMLFormElement>(null);
  const editingRow = editing && 'id' in editing ? rows.find(({ id }) => id === editing.id) : undefined;
  const editingPreset = editing && 'presetId' in editing ? customPresets.find(({ id }) => id === editing.presetId) : undefined;
  const close = () => setEditing(undefined);
  const managePresets = () => setEditing({ kind: 'manage-presets' });
  const validateSetup = () => setupForm.current?.reportValidity() ?? false;
  const openScheduleEditor = (editor: Editing) => {
    if (validateSetup()) setEditing(editor);
  };

  useSearchRequest('timetable', (request) => {
    switch (request.kind) {
      case 'section': openSearchSection(request.id); break;
      case 'date': {
        const weekday = days.find((weekday) => weekday === getDayName(request.date));
        if (weekday) {
          setSelectedDay(weekday);
          setOpenedDate(request.date);
          openSearchSection('timetable-schedule');
        }
        break;
      }
      case 'slot':
        if (days.includes(request.day) && rows.some(({ id, slots }) => id === request.id && slots[request.day])) {
          setSelectedDay(request.day);
          setOpenedDate(undefined);
          setEditing({ kind: 'slot', id: request.id, day: request.day });
        }
        break;
      case 'preset':
        if (customPresets.some(({ id }) => id === request.id)) setEditing({ kind: 'edit-preset', presetId: request.id });
        break;
      case 'manage-presets': managePresets(); break;
      case 'save-preset':
        if (rows.length && !invalidRows.size) setEditing({ kind: 'save-preset' });
        else openSearchSection('timetable-presets');
        break;
      case 'add-row': openScheduleEditor({ kind: 'time' }); break;
      case 'duplicate':
        if (copyDays.length && days.length > 1) openScheduleEditor({ kind: 'duplicate', source: copyDays.includes(day) ? day : copyDays[0] });
        break;
    }
  });

  const editRow = (id: string, edit: (row: TimetableRow) => TimetableRow) => {
    updateTimetable((previous) => ({ ...previous, rows: previous.rows.map((entry) => entry.id === id ? edit(entry) : entry) }));
  };
  const removeRow = (id: string) => {
    updateTimetable((previous) => {
      const rows = previous.rows.filter((entry) => entry.id !== id);
      return { ...previous, rows, presetId: rows.length ? previous.presetId : undefined };
    });
    close();
  };
  const saveWeek = (days: Weekday[]) => {
    updateTimetable((previous) => ({ ...previous, days }));
    if (!days.includes(selectedDay)) {
      setSelectedDay(days[0]);
      setOpenedDate(undefined);
    }
    close();
  };
  const addGeneratedRows = (generated: TimetableRow[]) => {
    updateTimetable((previous) => {
      const additionalRows = availableTimeRows(generated, previous.rows);
      return additionalRows.length ? { ...previous, rows: [...previous.rows, ...additionalRows] } : previous;
    });
  };
  const occupiedTargets = copyTargets.filter((target) => rows.some((row) => row.slots[target]));
  const copyDay = (targets: Weekday[]) => {
    if (!copySource || !targets.length) return;
    updateTimetable((previous) => {
      if (!previous.rows.some((row) => row.slots[copySource])) return previous;
      const days = timetableDays(previous);
      if (!days.includes(copySource)) return previous;
      const activeTargets = targets.filter((target) => days.includes(target));
      const rows = previous.rows.map((row) => {
        const slots = { ...row.slots };
        const source = slots[copySource];
        for (const target of activeTargets) {
          if (source) slots[target] = { ...source };
          else delete slots[target];
        }
        return { ...row, slots };
      });
      return { ...previous, rows };
    });
    close();
  };
  const applyPreset = (presetId: string) => {
    updateTimetable((previous) => {
      const planningPeriod = plainText(previous.academicSession ?? '')
        || (mode === 'study' ? activeStudent.batch || `${sessionYear}–${sessionYear + 1}` : '');
      return applyTimetablePreset(previous, mode, presetId, categories, planningPeriod);
    });
    close();
  };
  const savePreset = (name: string) => {
    const id = `custom:${crypto.randomUUID()}`;
    updateTimetable((previous) => saveTimetablePreset(previous, id, name));
    close();
  };
  const download = async (format: 'PDF' | 'XLSX' | 'CSV') => {
    if (!validateSetup() || invalidRows.size) return;
    setExporting(format);
    setError('');
    try {
      const { downloadTimetable } = await import('@/utils/timetableExport');
      await downloadTimetable(format, { ...timetable, academicSession: plainText(period) }, activeStudent, categories, mode);
    } catch {
      setError('Could not create the ' + format + ' export. Try again.');
    } finally {
      setExporting(undefined);
    }
  };

  const timeActions = (row: TimetableRow) => <div className="flex flex-wrap gap-1">
    <Button size="sm" variant="outline" className="px-2" aria-label={'Edit time row ' + row.start}
      onClick={() => openScheduleEditor({ kind: 'time', id: row.id })}><Pencil size={14} /> Edit</Button>
    <Button size="sm" variant="ghost" className="px-2" aria-label={'Remove time row ' + row.start} onClick={() => {
      if (Object.values(row.slots).some(Boolean)) setEditing({ kind: 'remove', id: row.id });
      else removeRow(row.id);
    }}><Trash2 size={15} /></Button>
  </div>;
  const timeLabel = (row: TimetableRow) => <div className="text-sm font-bold tabular-nums">
    {row.start}–{row.end}
    {invalidRows.has(row.id) && <span className="block text-xs text-danger-text">Check time range</span>}
    <div className="text-xs font-normal text-text-secondary">{periodMinutes(row)} min</div>
  </div>;
  const slotCard = (row: TimetableRow, weekday: Weekday) => {
    const slot = row.slots[weekday];
    const name = slot ? slotLabel(slot, categories) : '';
    const details = slot ? [mode !== 'personal' && timetableKind(slot, mode), slot.activityLabel, slot.topic, slot.priority].filter(Boolean).join(' · ') : '';
    return <button type="button" aria-label={slot ? 'Edit ' + name + ' on ' + weekday + ' at ' + row.start : 'Add slot on ' + weekday + ' at ' + row.start}
      onClick={() => openScheduleEditor({ kind: 'slot', id: row.id, day: weekday })}
      data-slot-color={slot?.color}
      style={slot ? { '--slot-color': timetableColor(slot.color) } as CSSProperties : undefined}
      className={slot
        ? 'timetable-slot flex min-h-12 w-full flex-col gap-1 rounded-xl border p-2 text-left [overflow-wrap:anywhere]'
        : 'flex min-h-12 w-full items-center justify-center gap-1 rounded-xl border border-dashed border-border-subtle text-xs font-semibold text-text-secondary hover:bg-bg-elevated'}>
      {slot ? <>
        <span className="flex w-full items-start justify-between gap-1 text-sm font-bold">{name}<Pencil aria-hidden="true" size={13} className="mt-0.5 shrink-0" /></span>
        {details && <span className="whitespace-pre-line text-xs">{details}</span>}
        {slot.notes && <span className="whitespace-pre-line text-xs opacity-80">{slot.notes}</span>}
      </> : <><Plus size={15} /> Add slot</>}
    </button>;
  };

  return <div className="min-w-0 space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">Timetable Studio</h1>
        <p className="mt-1 text-sm text-text-secondary">{labels.subtitle} · {labels.modeLabel}</p>
      </div>
      <div id="timetable-export" tabIndex={-1} role="group" aria-label="Download timetable" className="mobile-glass-card flex flex-wrap items-center gap-1 rounded-2xl border border-border-subtle bg-bg-card px-2">
        <span className="flex items-center gap-2 px-2 text-xs font-semibold text-text-secondary">
          <Download aria-hidden="true" size={15} /> Export
        </span>
        {(['PDF', 'XLSX', 'CSV'] as const).map((format) => <Button key={format} size="sm" variant="ghost"
          aria-label={'Download ' + format} aria-busy={exporting === format || undefined} disabled={!rows.length || Boolean(exporting) || Boolean(invalidRows.size)}
          className="rounded-lg px-2 font-semibold" onClick={() => void download(format)}>{format}</Button>)}
      </div>
      {exporting && <p role="status" className="sr-only">Preparing {exporting}…</p>}
      {invalidRows.size > 0 && <p role="alert" className="w-full text-sm text-danger-text">Edit overlapping or invalid time rows before exporting.</p>}
      {error && <p role="alert" className="w-full text-sm text-danger-text">{error}</p>}
    </header>

    <div className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-2">
      <Card id="timetable-week" tabIndex={-1} className="min-w-0 p-4 sm:p-5">
        <header className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-success-bg text-success-text">
            <CalendarRange size={19} aria-hidden="true" />
          </span>
          <h2 className="text-base font-bold">Week setup</h2>
        </header>
        <form ref={setupForm} className="mt-4 space-y-4" onSubmit={(event) => event.preventDefault()}>
          <div className="grid items-start gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,8.75rem),1fr))]">
            <label className="min-w-0 text-sm font-semibold">{labels.period}{mode === 'study' && <RequiredMark />}
              <Input className="mt-1" required={mode === 'study'} pattern={String.raw`.*\S.*`} maxLength={48}
                placeholder={mode === 'study' ? activeStudent.batch || 'e.g. 2026–2027' : 'e.g. This week'}
                value={period} onChange={(event) => {
                  const academicSession = stripTextControls(event.target.value);
                  updateTimetable((previous) => ({ ...previous, academicSession }));
                }} />
            </label>
            <div className="min-w-0">
              <label className="block text-sm font-semibold">Days in week<RequiredMark />
                <Select className="mt-1 pl-3 pr-7" required value={weekPreset} onChange={(event) => {
                  const selection = event.target.value as keyof typeof weekPresets | 'custom';
                  if (selection === 'custom') setEditing({ kind: 'week' });
                  else saveWeek(weekPresets[selection]);
                }}>
                  <option value="" disabled>Choose days</option>
                  <option value="5">Mon–Fri</option>
                  <option value="6">Mon–Sat</option>
                  <option value="7">Mon–Sun</option>
                  <option value="custom">Custom week</option>
                </Select>
              </label>
              {weekPreset === 'custom' && <Button type="button" size="sm" variant="ghost" className="mt-1 rounded-lg px-2"
                onClick={() => setEditing({ kind: 'week' })}>
                <Pencil aria-hidden="true" size={14} /> Edit days
              </Button>}
            </div>
          </div>

          <div id="timetable-presets" tabIndex={-1} className="rounded-2xl border border-border-subtle bg-bg-main/55">
            <div className="space-y-2 p-3">
              <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-2">
                <label htmlFor={presetSelectId} className="flex items-center gap-2 text-sm font-bold">
                  <Layers size={16} aria-hidden="true" className="shrink-0 text-holiday-text" /> Timetable presets
                </label>
                {appliedPreset && <Button type="button" size="sm" variant="ghost" className="shrink-0 rounded-lg px-2"
                  aria-label="Reapply preset" onClick={() => setEditing({ kind: 'preset', preset: appliedPreset })}>
                  <RotateCcw aria-hidden="true" size={15} className="shrink-0" /> Reapply
                </Button>}
              </div>
              <Select id={presetSelectId} className="truncate bg-bg-card font-semibold dark:bg-bg-card" value={appliedPreset?.id ?? ''} onChange={(event) => {
                const preset = presets.find(({ id }) => id === event.target.value);
                if (!preset) return;
                if (rows.length) setEditing({ kind: 'preset', preset });
                else applyPreset(preset.id);
              }}>
                <option value="" disabled>Choose a preset</option>
                <optgroup label="Built-in presets">
                  {labels.presets.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                </optgroup>
                {customPresets.length > 0 && <optgroup label="Custom presets">
                  {customPresets.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                </optgroup>}
              </Select>
            </div>
            <div className="flex flex-wrap gap-1.5 border-t border-border-subtle p-2">
              <Button type="button" size="sm" variant="ghost"
                className="flex-1 rounded-lg bg-success-bg px-2 font-semibold text-success-text dark:text-success-text"
                disabled={!rows.length || Boolean(invalidRows.size)}
                onClick={() => setEditing({ kind: 'save-preset' })}>
                <BookmarkPlus aria-hidden="true" size={15} className="shrink-0" /> Save as preset
              </Button>
              {customPresets.length > 0 && <Button type="button" size="sm" variant="ghost" className="flex-1 rounded-lg px-2"
                onClick={managePresets}>
                <Settings2 aria-hidden="true" size={15} className="shrink-0" /> Manage presets
              </Button>}
            </div>
          </div>
        </form>
      </Card>
      <TimeSlotGenerator rows={rows} validateSetup={validateSetup} onGenerate={addGeneratedRows} />
    </div>

    <Card id="timetable-schedule" tabIndex={-1} className="min-w-0 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle p-4 sm:px-5">
        <div>
          <h2 className="text-base font-bold">Weekly schedule</h2>
          <p className="mt-0.5 text-xs text-text-secondary">{rows.length} time {rows.length === 1 ? 'row' : 'rows'} · {days.length} {days.length === 1 ? 'day' : 'days'}</p>
          {openedDate && openedDay === day && <p className="mt-1 text-sm font-semibold">
            {openedDay}, {formatDisplayDate(openedDate)}
          </p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {rows.length > 0 && (
            <Button size="sm" variant="ghost" disabled={days.length < 2 || !copyDays.length}
              onClick={() => openScheduleEditor({ kind: 'duplicate', source: copyDays.includes(day) ? day : copyDays[0] })}
            ><Copy aria-hidden="true" size={15} /> Duplicate day</Button>
          )}
          <Button size="sm" variant="outline" onClick={() => openScheduleEditor({ kind: 'time' })}>
            <Plus aria-hidden="true" size={16} /> Add time row
          </Button>
        </div>
      </div>
      {rows.length === 0 ? (
        <div className="grid justify-items-center gap-2 bg-bg-main/40 px-4 py-7 text-center">
          <div className="grid size-10 place-items-center rounded-xl bg-bg-elevated text-text-secondary">
            <CalendarDays aria-hidden="true" size={21} />
          </div>
          <p className="text-sm font-semibold">No time rows yet</p>
          <p className="text-sm text-text-secondary">Generate time slots above or add a single time row.</p>
        </div>
      ) : (
        <>
          <div className="space-y-2 p-3 xl:hidden">
            <label className="flex min-w-0 items-center gap-3 rounded-xl bg-bg-elevated px-3 py-2 text-sm font-semibold">
              Day
              <Select className="min-w-0 flex-1" value={day} onChange={(event) => {
                setSelectedDay(event.target.value as Weekday);
                setOpenedDate(undefined);
              }}>
                {days.map((weekday) => <option key={weekday}>{weekday}</option>)}
              </Select>
            </label>
            {rows.map((row) => <div key={row.id} className="space-y-2 rounded-xl border border-border-subtle p-2">
              <div className="flex flex-wrap items-center justify-between gap-2">{timeLabel(row)}{timeActions(row)}</div>
              {slotCard(row, day)}
            </div>)}
          </div>
          <div className="hidden overflow-x-auto xl:block" tabIndex={0} role="region" aria-label="Weekly timetable grid">
            <table className="w-full table-fixed border-collapse text-left">
              <thead className="bg-[#E9EDC9] text-text-primary dark:bg-bg-elevated">
                <tr><th scope="col" className="w-36 p-3 text-sm">Time</th>
                  {days.map((weekday) => <th key={weekday} scope="col" title={weekday}
                    className={cn('min-w-24 p-2 text-sm', weekday === openedDay && 'bg-success-bg text-success-text')}>
                    {weekday.slice(0, 3)}
                  </th>)}
                </tr>
              </thead>
              <tbody>{rows.map((row) => <tr key={row.id} className="border-t border-border-subtle">
                <th scope="row" className="p-2 align-top">{timeLabel(row)}<div className="mt-1">{timeActions(row)}</div></th>
                {days.map((weekday) => <td key={weekday} className="border-l border-border-subtle p-1.5 align-top">{slotCard(row, weekday)}</td>)}
              </tr>)}</tbody>
            </table>
          </div>
        </>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-3 border-t border-border-subtle px-4 py-2 sm:px-5">
        <div className="space-y-0.5 py-2 text-xs text-text-secondary">
          {plannerModes.includes('planner') && <p>Scheduled slots appear automatically in {workspaceLabels.planner} on matching dates from today onward.</p>}
          <p role="status">{cloudStatus ?? 'Changes save automatically in this browser.'}</p>
        </div>
        {rows.length > 0 && <Button size="sm" variant="ghost" className="text-danger-text" onClick={() => setEditing({ kind: 'clear' })}>
          <Trash2 aria-hidden="true" size={14} /> Clear timetable
        </Button>}
      </div>
    </Card>

    {rows.length > 0 && <Card id="timetable-statistics" tabIndex={-1} className="space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
        <h2 className="text-lg font-bold">Timetable statistics</h2>
        <div className="flex flex-wrap items-center gap-2">
          <StatisticsPeriodPicker label="Timetable statistics period" value={statisticsPeriod} options={statisticsPeriods} onChange={setStatisticsPeriod} />
          {dailyStatistics && <label className="inline-flex min-w-0 items-center gap-2 text-sm font-semibold">
            Day
            <Select value={statisticsDay} className="w-auto" onChange={(event) => setStatisticsDay(event.target.value as Weekday)}>
              {days.map((weekday) => <option key={weekday}>{weekday}</option>)}
            </Select>
          </label>}
        </div>
      </div>
      {allocation.length === 0 && breakdown.length === 0 && <p role="status" className="text-sm text-text-secondary">
        No tracked time {dailyStatistics ? 'on ' + statisticsDay : 'this week'}.
      </p>}
      {[{ title: dailyStatistics ? labels.dailySummary : labels.summary, metrics: allocation }, { title: labels.breakdown, metrics: breakdown }].map(({ title, metrics }) =>
        metrics.length > 0 && <section key={title}>
          <h3 className="text-base font-bold">{title}</h3>
          <dl className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {metrics.map(({ label, minutes, share }) => <div key={label} className="min-w-0 rounded-xl bg-bg-elevated p-3">
              <dt className="break-words text-sm font-bold">{label}</dt>
              <dd className="mt-1 text-sm text-text-secondary">{Math.floor(minutes / 60)} hr {minutes % 60} min · {share}%</dd>
            </div>)}
          </dl>
        </section>)}
    </Card>}

    {editing?.kind === 'save-preset' && <CustomPresetEditor names={presets.map(({ label }) => label)} onClose={close} onSave={savePreset} />}
    {editing?.kind === 'manage-presets' && <Modal open title="Manage custom presets" onClose={close}>
      {customPresets.length === 0 ? <p className="text-sm text-text-secondary">There are no saved custom presets for this mode.</p> :
        <ul className="divide-y divide-border-subtle">
          {customPresets.map(({ id, label }) => <li key={id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
            <span className="min-w-0 flex-[1_1_10rem] text-sm font-semibold [overflow-wrap:anywhere]">{label}</span>
            <div className="flex flex-wrap gap-1">
              <Button size="sm" variant="outline" aria-label={`Edit preset ${label}`}
                onClick={() => setEditing({ kind: 'edit-preset', presetId: id })}><Pencil size={15} /> Edit</Button>
              <Button size="sm" variant="ghost" className="text-danger-text" aria-label={`Remove preset ${label}`}
                onClick={() => setEditing({ kind: 'remove-preset', presetId: id })}><Trash2 size={15} /> Remove</Button>
            </div>
          </li>)}
        </ul>}
    </Modal>}
    {editing?.kind === 'edit-preset' && editingPreset && <CustomPresetEditor key={editingPreset.id}
      initialName={editingPreset.label} names={presets.filter(({ id }) => id !== editingPreset.id).map(({ label }) => label)}
      canUseCurrentSchedule={rows.length > 0 && invalidRows.size === 0} onClose={managePresets}
      onSave={(name, useCurrentSchedule) => {
        updateTimetable((previous) => editTimetablePreset(previous, editingPreset.id, name, useCurrentSchedule));
        managePresets();
      }} />}
    {editing?.kind === 'remove-preset' && editingPreset && <Modal open title="Remove custom preset?" onClose={managePresets}>
      <p className="break-words text-sm text-text-secondary">Remove {editingPreset.label} from your preset picker? You can keep using your current timetable.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="danger" onClick={() => {
          updateTimetable((previous) => removeTimetablePreset(previous, editingPreset.id));
          managePresets();
        }}>Remove preset</Button>
        <Button variant="outline" onClick={managePresets}>Cancel</Button>
      </div>
    </Modal>}
    {editing?.kind === 'preset' && <Modal open title="Timetable Studio • Apply preset" onClose={close}>
      <p className="text-sm text-text-secondary">Apply {editing.preset.label}? This replaces the current timetable rows and slots in this mode.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => applyPreset(editing.preset.id)}>Replace with preset</Button>
        <Button variant="outline" onClick={close}>Cancel</Button>
      </div>
    </Modal>}
    {editing?.kind === 'week' && <WeekEditor days={days} onClose={close} onSave={saveWeek} />}
    {editing?.kind === 'time' && (!editing.id || editingRow) && <TimeEditor row={editingRow} rows={timetable.rows} onClose={close} onSave={(time) => {
      const id = editingRow?.id ?? crypto.randomUUID();
      updateTimetable((previous) => {
        if (!(periodMinutes(time) > 0) || overlappingTimeRow(previous.rows, time, editingRow?.id)) return previous;
        const rows = editingRow
          ? previous.rows.map((row) => row.id === id ? { ...row, ...time } : row)
          : [...previous.rows, { id, ...time, slots: {} }];
        return { ...previous, rows };
      });
      close();
    }} />}
    {editing?.kind === 'slot' && editingRow && <SlotEditor slot={editingRow.slots[editing.day]}
      subtitle={editing.day + ' · ' + editingRow.start + '–' + editingRow.end} categories={categories} syllabusChapters={syllabus.chapters}
      syllabusAvailable={isViewAvailable('syllabus')} mode={mode} onClose={close}
      onSave={(slot?: TimetableSlot) => {
        const weekday = editing.day;
        editRow(editingRow.id, (row) => {
          const slots = { ...row.slots };
          if (slot) slots[weekday] = slot;
          else delete slots[weekday];
          return { ...row, slots };
        });
        close();
      }} />}
    {copySource && copyTo && <Modal open
      title={editing?.kind === 'duplicate' && editing.confirmAll ? 'Timetable Studio • Replace existing slots?' : 'Timetable Studio • Duplicate day'} onClose={close}>
      {editing?.kind === 'duplicate' && editing.confirmAll ? <>
        <p className="text-sm text-text-secondary">Copy {copySource} to every other day? This replaces all existing slots on {occupiedTargets.join(', ')}.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="danger" onClick={() => copyDay(copyTargets)}>Replace and duplicate</Button>
          <Button variant="outline" onClick={() => setEditing({ kind: 'duplicate', source: copySource })}>Back</Button>
        </div>
      </> : <>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="min-w-0 text-sm font-semibold">Copy from
            <Select className="mt-1" value={copySource} onChange={(event) => setEditing({ kind: 'duplicate', source: event.target.value as Weekday })}>
              {copyDays.map((weekday) => <option key={weekday}>{weekday}</option>)}
            </Select>
          </label>
          <label className="min-w-0 text-sm font-semibold">Copy to
            <Select className="mt-1" value={copyTo} onChange={(event) => setDestination(event.target.value as Weekday)}>
              {copyTargets.map((weekday) => <option key={weekday}>{weekday}</option>)}
            </Select>
          </label>
        </div>
        {rows.some((row) => row.slots[copyTo]) && <p className="mt-2 text-sm text-danger-text">This replaces all existing slots on {copyTo}.</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => copyDay([copyTo])}>Duplicate schedule</Button>
          <Button variant="outline" onClick={() => {
            if (occupiedTargets.length) setEditing({ kind: 'duplicate', source: copySource, confirmAll: true });
            else copyDay(copyTargets);
          }}>Duplicate to All Days</Button>
          <Button variant="outline" onClick={close}>Cancel</Button>
        </div>
      </>}
    </Modal>}
    {(editing?.kind === 'clear' || editing?.kind === 'remove') && <Modal open
      title={editing.kind === 'clear' ? 'Timetable Studio • Clear timetable?' : 'Timetable Studio • Remove time row?'} onClose={close}>
      <p className="text-sm text-text-secondary">{editing.kind === 'clear' ? 'All time rows and their slots will be removed.' : 'This removes the time row and its slots for every day.'}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="danger" onClick={() => {
          if (editing.kind === 'remove') removeRow(editing.id);
          else { updateTimetable((previous) => ({ ...previous, rows: [], presetId: undefined })); close(); }
        }}>{editing.kind === 'clear' ? 'Clear timetable' : 'Remove time row'}</Button>
        <Button variant="outline" onClick={close}>Cancel</Button>
      </div>
    </Modal>}
  </div>;
}
