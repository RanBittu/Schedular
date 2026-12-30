import { QuickActions } from '@/components/ui/QuickActions';
import { AiTimetable } from '@/components/ai/AiTimetable';
import { openSearchSection, useSearchRequest } from '@/components/layout/searchNavigation';
import { useEffect, useId, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent } from 'react';
import { ArrowDown, ArrowUp, ArrowLeftRight, BookmarkPlus, CalendarDays, CalendarRange, ClipboardPaste, Copy, Download, GripVertical, Layers, Pencil, Plus, RotateCcw, Settings2, Trash2 } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { RequiredMark, Button, Card, Input, Modal, Select } from '@/components/ui/Primitives';
import { StatisticsPeriodPicker } from '@/components/ui/StatisticsPeriodPicker';
import { editTimetableSlots, moveTimeRow, periodMinutes, slotLabel, timetableColor, timetableDays, timetableRows, weekPresets, type TimetableCell, type TimetableSlotEdit } from '@/services/timetable';
import { applyTimetablePreset, editTimetablePreset, removeTimetablePreset, saveTimetablePreset, timetableFor, timetableKind, timetableMetrics, timetableModeFor, timetableModes } from '@/services/timetableModes';
import { plainText, stripTextControls } from '@/utils/plainText';
import { cn } from '@/utils/cn';
import { formatDisplayDate, getDayName } from '@/utils/dateUtils';
import type { TimetableRow, TimetableSlot, Weekday } from '@/types/timetable';
import { CustomPresetEditor, SlotEditor, TimeEditor, TransferSlotEditor, WeekEditor } from './TimetableEditors';
import { TimeSlotGenerator } from './TimeSlotGenerator';

type Editing = { kind: 'time'; id?: string } | { kind: 'slot' | 'transfer'; id: string; day: Weekday }
  | { kind: 'preset'; preset: { id: string; label: string } } | { kind: 'save-preset' } | { kind: 'manage-presets' }
  | { kind: 'edit-preset' | 'remove-preset'; presetId: string }
  | { kind: 'week' } | { kind: 'remove'; id: string } | { kind: 'clear' } | { kind: 'duplicate'; source: Weekday; confirmAll?: boolean };

const statisticsPeriods = [{ value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }] as const;
const sameCell = (a: TimetableCell | undefined, b: TimetableCell) => a?.rowId === b.rowId && a.day === b.day;

export default function TimetableView() {
  const { activeStudent, categories, updateTimetable, cloudStatus, useCase, plannerModes, workspaceLabels, today, syllabus, isViewAvailable, undoNotice } = useScheduler();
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
  const invalidRows = new Set(rows.filter((row) => !(periodMinutes(row) > 0)).map(({ id }) => id));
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
  const [clipboard, setClipboard] = useState<{ slot: TimetableSlot; stamp: boolean }>();
  const [dragging, setDragging] = useState<TimetableCell>();
  const [dropTarget, setDropTarget] = useState<TimetableCell>();
  const dragSource = useRef<{ cell: TimetableCell; rows: TimetableRow[] }>();
  const clipboardBar = useRef<HTMLDivElement>(null);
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

  useEffect(() => {
    if (!clipboard) return;
    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog[open]')) return;
      if (clipboardBar.current?.contains(document.activeElement)) document.getElementById('timetable-schedule')?.focus({ preventScroll: true });
      setClipboard(undefined);
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [clipboard]);

  const [exportSearchCount, setExportSearchCount] = useState(0);
  useSearchRequest('timetable', (request) => {
    switch (request.kind) {
      case 'section':
        if (request.id === 'timetable-export') setExportSearchCount((count) => count + 1);
        else openSearchSection(request.id);
        break;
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

  const commitSlots = (edits: TimetableSlotEdit[], message?: string, baseline = timetable.rows) => {
    updateTimetable((previous) => {
      const activeDays = timetableDays(previous);
      if (!edits.every(({ day }) => activeDays.includes(day))) return previous;
      const rows = editTimetableSlots(previous.rows, baseline, edits);
      return rows === previous.rows ? previous : { ...previous, rows };
    }, message, (before, after, current) => {
      const original = new Map(before.rows.map(({ id, slots }) => [id, slots]));
      const applied = new Map(after.rows.map(({ id, slots }) => [id, slots]));
      const restore = edits.flatMap(({ rowId, day }) => {
        const slot = original.get(rowId)?.[day];
        return slot === applied.get(rowId)?.[day] ? [] : [{ rowId, day, slot }];
      });
      const rows = editTimetableSlots(current.rows, after.rows, restore);
      return rows === current.rows ? current : { ...current, rows };
    });
  };
  const pasteSlot = (row: TimetableRow, day: Weekday) => {
    if (!clipboard || !validateSetup()) return;
    commitSlots([{ rowId: row.id, day, slot: structuredClone(clipboard.slot) }], row.slots[day] ? 'Period replaced.' : undefined);
  };
  const copySlot = (slot: TimetableSlot) => setClipboard({ slot: structuredClone(slot), stamp: true });
  const transferSlot = (source: TimetableCell, target: TimetableCell, copy: boolean, baseline = timetable.rows) => {
    if (sameCell(source, target) || !days.includes(source.day)) return;
    const slot = baseline.find(({ id }) => id === source.rowId)?.slots[source.day];
    const destination = baseline.find(({ id }) => id === target.rowId);
    if (!slot || !destination) return;
    const replaced = destination.slots[target.day];
    const edits = [{ ...target, slot: copy ? structuredClone(slot) : slot }];
    if (!copy) {
      commitSlots([...edits, { ...source, slot: replaced }], replaced ? 'Periods swapped.' : 'Period moved.', baseline);
    } else {
      commitSlots([...edits, { ...source, slot }], replaced ? 'Period replaced.' : undefined, baseline);
    }
  };
  const endDrag = () => {
    dragSource.current = undefined;
    setDragging(undefined);
    setDropTarget(undefined);
  };
  const overCell = (event: DragEvent<HTMLTableCellElement>, cell: TimetableCell) => {
    const source = dragSource.current;
    if (!source || sameCell(source.cell, cell)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = event.altKey ? 'copy' : 'move';
    setDropTarget((previous) => sameCell(previous, cell) ? previous : cell);
  };
  const removeRow = (id: string) => {
    updateTimetable((previous) => {
      const rows = previous.rows.filter((entry) => entry.id !== id);
      return { ...previous, rows, presetId: rows.length ? previous.presetId : undefined };
    }, 'Time row removed');
    close();
  };
  const saveWeek = (days: Weekday[]) => {
    updateTimetable((previous) => ({ ...previous, days }), 'Timetable days updated');
    if (!days.includes(selectedDay)) {
      setSelectedDay(days[0]);
      setOpenedDate(undefined);
    }
    close();
  };
  const addGeneratedRows = (generated: TimetableRow[]) => {
    updateTimetable((previous) => ({ ...previous, rows: [...previous.rows, ...generated] }));
  };
  const occupiedTargets = copyTargets.filter((target) => rows.some((row) => row.slots[target]));
  const copyDay = (targets: Weekday[]) => {
    if (!copySource || !copyDays.includes(copySource) || !targets.length) return;
    const edits = rows.flatMap((row) => targets.map((day) => ({
      rowId: row.id, day, slot: row.slots[copySource] ? structuredClone(row.slots[copySource]) : undefined,
    })));
    commitSlots(edits, targets.some((day) => occupiedTargets.includes(day)) ? 'Day schedule replaced.' : undefined);
    close();
  };
  const applyPreset = (presetId: string) => {
    updateTimetable((previous) => {
      const planningPeriod = plainText(previous.academicSession ?? '')
        || (mode === 'study' ? activeStudent.batch || `${sessionYear}–${sessionYear + 1}` : '');
      return applyTimetablePreset(previous, mode, presetId, categories, planningPeriod);
    }, 'Timetable preset applied');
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

  const rowNumbers = new Map(rows.map((row, index) => [row.id, index + 1]));
  const timeActions = (row: TimetableRow) => <div className="flex flex-wrap gap-1">
    {rows.length > 1 && <div className="flex gap-1">
      {([-1, 1] as const).map((direction) => {
        const label = `Move row ${rowNumbers.get(row.id)} ${direction === -1 ? 'up' : 'down'} for all days`;
        return <Button key={direction} size="sm" variant="outline" className="px-2" title={label} aria-label={label}
          disabled={rowNumbers.get(row.id) === (direction === -1 ? 1 : rows.length)}
          onClick={() => updateTimetable((previous) => moveTimeRow(previous, row.id, direction), 'Time row moved')}>
          {direction === -1 ? <ArrowUp size={15} /> : <ArrowDown size={15} />}
        </Button>;
      })}
    </div>}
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
    <div className="text-xs font-normal text-text-secondary">Row {rowNumbers.get(row.id)} · {periodMinutes(row)} min</div>
  </div>;
  const slotCard = (row: TimetableRow, weekday: Weekday, desktop = false) => {
    const cell = { rowId: row.id, day: weekday };
    const slot = row.slots[weekday];
    const name = slot ? slotLabel(slot, categories) : '';
    const location = `${weekday} at ${row.start}, row ${rowNumbers.get(row.id)}`;
    const details = slot ? [mode !== 'personal' && timetableKind(slot, mode), slot.activityLabel, slot.topic, slot.priority].filter(Boolean).join(' · ') : '';
    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
      if ((!event.ctrlKey && !event.metaKey) || event.altKey || event.shiftKey) return;
      switch (event.key.toLowerCase()) {
        case 'c':
          if (!slot || window.getSelection()?.toString()) return;
          event.preventDefault();
          copySlot(slot);
          break;
        case 'v':
          if (!clipboard) return;
          event.preventDefault();
          pasteSlot(row, weekday);
          break;
        case 'z':
          if (!undoNotice) return;
          event.preventDefault();
          undoNotice.undo();
          break;
      }
    };

    return <div data-slot-color={slot?.color}
      style={slot ? { '--slot-color': timetableColor(slot.color) } as CSSProperties : undefined}
      className={cn('flex h-full min-w-0 flex-col rounded-xl border [overflow-wrap:anywhere]',
        slot ? 'timetable-slot' : 'border-dashed border-border-subtle text-text-secondary hover:bg-bg-elevated',
        desktop && sameCell(dragging, cell) && 'opacity-50')}
      onKeyDown={onKeyDown}
      draggable={desktop && Boolean(slot)}
      onDragStart={desktop && slot ? (event) => {
        dragSource.current = { cell, rows: timetable.rows };
        event.dataTransfer.setData('application/x-scheduler-period', JSON.stringify(cell));
        event.dataTransfer.effectAllowed = 'copyMove';
        setDragging(cell);
      } : undefined}
      onDragEnd={desktop ? endDrag : undefined}>
      <button type="button"
        aria-label={clipboard?.stamp ? `${slot ? 'Replace' : 'Paste period on'} ${name ? name + ' on ' : ''}${location}`
          : slot ? `Edit ${name} on ${location}` : `Add slot on ${location}`}
        onClick={() => clipboard?.stamp ? pasteSlot(row, weekday) : openScheduleEditor({ kind: 'slot', id: row.id, day: weekday })}
        className={cn('flex min-h-12 w-full rounded-xl p-2 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-primary',
          slot ? 'flex-1 flex-col gap-1 text-left' : 'flex-1 items-center justify-center gap-1 text-xs font-semibold')}>
        {slot ? <>
          <span className="flex w-full items-start justify-between gap-1 text-sm font-bold">{name}
            {clipboard?.stamp ? <ClipboardPaste aria-hidden="true" size={13} className="mt-0.5 shrink-0" />
              : <Pencil aria-hidden="true" size={13} className="mt-0.5 shrink-0" />}
          </span>
          {details && <span className="whitespace-pre-line text-xs">{details}</span>}
          {slot.notes && <span className="whitespace-pre-line text-xs opacity-80">{slot.notes}</span>}
        </> : clipboard?.stamp ? <><ClipboardPaste aria-hidden="true" size={15} /> Paste period</> : <><Plus aria-hidden="true" size={15} /> Add slot</>}
      </button>
      {(slot || (clipboard && !clipboard.stamp)) && <div className="timetable-slot-actions flex flex-wrap items-center gap-0.5 px-1 pb-1">
        {slot && <>
          <button type="button" className="timetable-slot-action" title="Copy period" aria-label={`Copy period: ${name} on ${location}`}
            onClick={() => copySlot(slot)}><Copy aria-hidden="true" size={15} /></button>
          <button type="button" className="timetable-slot-action" title="Duplicate / Move / Swap" aria-label={`Duplicate / Move / Swap: ${name} on ${location}`}
            onClick={() => openScheduleEditor({ kind: 'transfer', id: row.id, day: weekday })}><ArrowLeftRight aria-hidden="true" size={15} /></button>
        </>}
        {clipboard && !clipboard.stamp && <button type="button" className="timetable-slot-action" title={slot ? 'Replace with copied period' : 'Paste period'}
          aria-label={`Paste period on ${location}`} onClick={() => pasteSlot(row, weekday)}><ClipboardPaste aria-hidden="true" size={15} /></button>}
        {slot && desktop && <span className="grid size-7 cursor-grab place-items-center rounded-md active:cursor-grabbing"
          title="Drag to move or swap. Hold Alt / Option to copy." aria-hidden="true"><GripVertical size={16} /></span>}
      </div>}
    </div>;
  };

  return <div className="min-w-0 space-y-5">
    <header className="flex items-center justify-between gap-x-6 gap-y-3">
      <div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">Timetable Studio</h1>
        <p className="mt-1 text-sm text-text-secondary">{labels.subtitle} · {labels.modeLabel}</p>
      </div>
      <QuickActions revealCount={exportSearchCount}>
        {(['PDF', 'XLSX', 'CSV'] as const).map((format) => <Button key={format} variant="outline"
          aria-busy={exporting === format || undefined} disabled={!rows.length || Boolean(exporting) || Boolean(invalidRows.size)}
          onClick={() => void download(format)}>
          <Download aria-hidden="true" size={15} /> Download {format}
        </Button>)}
      </QuickActions>
      {exporting && <p role="status" className="sr-only">Preparing {exporting}…</p>}
      {invalidRows.size > 0 && <p role="alert" className="w-full text-sm text-danger-text">Edit invalid time rows before exporting.</p>}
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

    <Card id="timetable-schedule" tabIndex={-1} className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle p-4 sm:px-5">
        <div>
          <h2 className="text-base font-bold">Weekly schedule</h2>
          <p className="mt-0.5 text-xs text-text-secondary">{rows.length} time {rows.length === 1 ? 'row' : 'rows'} · {days.length} {days.length === 1 ? 'day' : 'days'}</p>
          {openedDate && openedDay === day && <p className="mt-1 text-sm font-semibold">
            {openedDay}, {formatDisplayDate(openedDate)}
          </p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AiTimetable schedule={timetable} />
          {rows.some((row) => row.position !== undefined) && <Button size="sm" variant="ghost"
            onClick={() => updateTimetable((previous) => ({
              ...previous, rows: previous.rows.map(({ position: _position, ...row }) => row),
            }), 'Rows sorted by time')}>Sort by time</Button>}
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
      {clipboard && <div ref={clipboardBar} className="sticky top-0 z-10 flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border-subtle bg-bg-card px-3 py-1.5 shadow-sm sm:px-5">
        <div role="status" className="flex min-w-0 flex-1 basis-36 items-center gap-2 text-sm font-semibold [overflow-wrap:anywhere]">
          <span aria-hidden="true" className="size-3.5 shrink-0 rounded-full border border-border-subtle" style={{ backgroundColor: timetableColor(clipboard.slot.color) }} />
          <span>Copied: {slotLabel(clipboard.slot, categories)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <Button size="sm" aria-pressed={clipboard.stamp} variant={clipboard.stamp ? 'primary' : 'outline'}
            onClick={() => setClipboard({ ...clipboard, stamp: !clipboard.stamp })}>Stamp mode</Button>
          <Button size="sm" variant="ghost" onClick={() => {
            document.getElementById('timetable-schedule')?.focus({ preventScroll: true });
            setClipboard(undefined);
          }}>Done</Button>
        </div>
      </div>}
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
                {days.map((weekday) => {
                  const cell = { rowId: row.id, day: weekday };
                  return <td key={weekday} className={cn('border-l border-border-subtle p-1.5 align-top',
                    sameCell(dropTarget, cell) && 'timetable-drop-target')}
                    onDragOver={(event) => overCell(event, cell)}
                    onDragLeave={(event) => {
                      if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
                      setDropTarget((previous) => sameCell(previous, cell) ? undefined : previous);
                    }}
                    onDrop={(event) => {
                      const source = dragSource.current;
                      if (!source || sameCell(source.cell, cell)) return;
                      event.preventDefault();
                      if (validateSetup()) transferSlot(source.cell, cell, event.altKey, source.rows);
                      endDrag();
                    }}>{slotCard(row, weekday, true)}</td>;
                })}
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
        if (!(periodMinutes(time) > 0)) return previous;
        const rows = editingRow
          ? previous.rows.map((row) => row.id === id ? { ...row, ...time } : row)
          : [...previous.rows, { id, ...time, slots: {} }];
        return { ...previous, rows };
      });
      close();
    }} />}
    {editing?.kind === 'slot' && editingRow && days.includes(editing.day) && <SlotEditor slot={editingRow.slots[editing.day]}
      sourceDay={editing.day} days={days} occupiedDays={days.filter((day) => Boolean(editingRow.slots[day]))}
      subtitle={editing.day + ' · ' + editingRow.start + '–' + editingRow.end} categories={categories} syllabusChapters={syllabus.chapters}
      syllabusAvailable={isViewAvailable('syllabus')} mode={mode} onClose={close}
      onSave={(slot, additionalDays = []) => {
        const edits = [editing.day, ...additionalDays].map((day) => ({ rowId: editingRow.id, day, slot: slot && structuredClone(slot) }));
        const replaced = additionalDays.some((day) => editingRow.slots[day]);
        commitSlots(edits, !slot ? 'Period removed.' : replaced ? 'Repeating periods saved.' : undefined);
        close();
      }} />}
    {editing?.kind === 'transfer' && editingRow && days.includes(editing.day) && editingRow.slots[editing.day] && <TransferSlotEditor
      source={{ rowId: editingRow.id, day: editing.day }} days={days} rows={rows}
      name={slotLabel(editingRow.slots[editing.day]!, categories)} onClose={close}
      onTransfer={(target, copy) => {
        transferSlot({ rowId: editingRow.id, day: editing.day }, target, copy);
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
          else { updateTimetable((previous) => ({ ...previous, rows: [], presetId: undefined }), 'Timetable cleared'); close(); }
        }}>{editing.kind === 'clear' ? 'Clear timetable' : 'Remove time row'}</Button>
        <Button variant="outline" onClick={close}>Cancel</Button>
      </div>
    </Modal>}
  </div>;
}
