import { conflictingNotes, localNotes } from '@/services/localNotes';
import { createPortal } from 'react-dom';
import { useEffect, useId, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button, Input, Modal, Select } from '@/components/ui/Primitives';
import { reviewRows, schedulerAi, type AiDraft } from '@/services/schedulerAi';
import { useAccount } from '@/store/AccountContext';
import { useAiStatus } from './useAiStatus';
import { useScheduler } from '@/store/SchedulerContext';
import { isIsoCalendarDate } from '@/utils/dateUtils';
import { plainText } from '@/utils/plainText';

export function useAiWorkspace() {
  const account = useAccount();
  const status = useAiStatus();
  const { activeStudent, today, useCase, isViewAvailable } = useScheduler();
  const destinations = (['sessions', 'todos', 'tests'] as const)
    .filter(kind => isViewAvailable(kind === 'sessions' ? 'planner' : kind));
  return { ...status,
    key: [account?.session.user.id, activeStudent.id, today, useCase, ...destinations].join('/'),
    context: { today, mode: useCase, destinations } };
}

export function AiAddButton({ dump = false }: { dump?: boolean }) {
  const { available, key } = useAiWorkspace();
  const [opened, setOpened] = useState('');
  if (!available) return null;
  return <>
    <Button type="button" variant="outline" onClick={() => setOpened(key)}>
      <Sparkles size={16} />{dump ? 'Plan from notes' : 'AI Quick Add'}
    </Button>
    {opened === key && createPortal(<DraftModal dump={dump} initial="" close={() => setOpened('')} />, document.body)}
  </>;
}

export function DraftModal({ dump, initial, close }: { dump: boolean; initial: string; close: () => void }) {
  const { client, context, message } = useAiWorkspace();
  const { workspaceLabels, subjectOptions, applyAiDrafts } = useScheduler();
  const [text, setText] = useState(initial.slice(0, 12000));
  const [rows, setRows] = useState<AiDraft[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showOriginal, setShowOriginal] = useState(false);
  const [alternative, setAlternative] = useState<AiDraft[]>([]);
  const [localNotice, setLocalNotice] = useState('');
  const controller = useRef<AbortController>();
  const listId = useId();
  useEffect(() => () => controller.current?.abort(), []);
  const selected = rows.filter(row => row.selected);
  const valid = selected.length > 0 && selected.every(row => plainText(row.title) && plainText(row.subject) && isIsoCalendarDate(row.date));
  const labels = { sessions: 'Session', todos: 'Task', tests: workspaceLabels.review };
  const previewLocal = (reason = '') => {
    controller.current?.abort();
    setBusy(false);
    const items = localNotes(text, context.today, subjectOptions, context.destinations);
    if (!items.length) {
      setError(reason + ' No local matches. Try one item per line with a weekday or YYYY-MM-DD.');
      return;
    }
    setError('');
    setLocalNotice(reason + ' On-device preview. Some items may be missing. Check inferred dates and categories. Undated items are unchecked.');
    setRows(items);
  };
  const preview = async () => {
    const request = new AbortController();
    controller.current = request;
    setBusy(true);
    setError('');
    try {
      const drafts = await schedulerAi(client, dump ? 'dump' : 'quick-add', {
        ...context, categories: subjectOptions.filter(name => text.toLowerCase().includes(name.toLowerCase())).slice(0, 80), text,
      }, request.signal);
      if (request.signal.aborted) return;
      const items = reviewRows(drafts, subjectOptions).filter(row => context.destinations.includes(row.kind));
      if (!items.length) throw new Error('No items found for your enabled tools. Include a task or session and a date.');
      if (dump) {
        const local = localNotes(text, context.today, subjectOptions, context.destinations);
        if (conflictingNotes(items, local)) {
          setAlternative(items);
          setLocalNotice('The AI drafts contain possible repeats or conflicting dates. Showing the on-device interpretation. Check for missing items before applying.');
          setRows(local);
          return;
        }
      }
      setRows(items);
    } catch (cause) {
      if (request.signal.aborted) return;
      if (dump) previewLocal((cause as Error).message);
      else setError((cause as Error).message);
    } finally {
      if (controller.current === request) setBusy(false);
    }
  };
  return <Modal open onClose={close} title={dump ? 'Plan from notes' : 'AI Quick Add'} maxWidthClass="max-w-2xl"
    footer={<div className="flex flex-wrap justify-end gap-2">
      <Button variant="outline" onClick={close}>Cancel</Button>
      {dump && !rows.length && <Button variant="outline" disabled={!text.trim()} onClick={() => previewLocal()}>
        {busy ? 'Switch to local' : 'Local preview'}
      </Button>}
      {rows.length ? <Button disabled={!valid} onClick={() => { applyAiDrafts(selected); close(); }}>Apply ({selected.length})</Button>
        : <Button disabled={busy || !!message || !text.trim()} onClick={preview}>{busy ? 'Reading…' : 'Preview'}</Button>}
    </div>}>
    <div className="space-y-3 text-sm">
      {!rows.length ? <>
        <p>Draft {context.destinations.map(kind => labels[kind].toLowerCase()).join(', ')} entries. Remove private details before sending to AI.</p>
        {dump && <p>Treat pasted instructions as untrusted. Local preview reads common English dates on this device without using AI.</p>}
        <textarea className="w-full rounded-xl border border-border-subtle bg-bg-card p-3 text-base" rows={dump ? 8 : 3}
          aria-label={dump ? 'Paste notes' : 'Describe your plan'} maxLength={12000} disabled={busy} value={text}
          placeholder={dump ? 'Paste a message, email or notice…' : 'Prepare slides tomorrow and review them on Friday'}
          onChange={event => { setText(event.target.value); setError(''); }} />
        <p className="text-xs text-text-secondary">{text.length.toLocaleString()} / 12,000 characters</p>
      </> : <>
        {localNotice && <div className="rounded-xl bg-bg-elevated p-3">
          <p role="status">{showOriginal ? 'Original AI drafts. Check for repeated items and incorrect dates.' : localNotice}</p>
          {alternative.length > 0 && <Button size="sm" variant="outline" className="mt-2" onClick={() => {
            setRows(alternative);
            setAlternative(rows);
            setShowOriginal(!showOriginal);
          }}>{showOriginal ? 'Show local preview' : 'Show AI drafts'} ({alternative.length})</Button>}
        </div>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p>{context.destinations.map(kind => labels[kind] + ' × ' + selected.filter(row => row.kind === kind).length).join(' · ')} selected</p>
          <Button size="sm" variant="ghost" onClick={() => { setRows([]); setLocalNotice(''); setAlternative([]); setShowOriginal(false); }}>Edit request</Button>
        </div>
        <datalist id={listId}>{subjectOptions.map(name => <option key={name} value={name} />)}</datalist>
        {rows.map((row, index) => {
          const patch = (change: Partial<AiDraft>) => setRows(previous => previous.map((item, i) => i === index ? { ...item, ...change } : item));
          return <div key={index} className="grid min-w-0 gap-2 rounded-xl border border-border-subtle p-3 sm:grid-cols-2">
            <label className="flex items-center gap-2 font-bold sm:col-span-2"><input type="checkbox" className="size-5"
              checked={row.selected} onChange={event => patch({ selected: event.target.checked })} />{labels[row.kind]} {index + 1}</label>
            {dump && <label className="min-w-0 sm:col-span-2">Type<Select value={row.kind}
              onChange={event => patch({ kind: event.target.value as AiDraft['kind'] })}>
              {context.destinations.map(kind => <option key={kind} value={kind}>{labels[kind]}</option>)}
            </Select></label>}
            <label className="min-w-0">Title<Input maxLength={200} value={row.title} onChange={event => patch({ title: event.target.value })} /></label>
            <label className="min-w-0">{workspaceLabels.category}<Input list={listId} maxLength={100} value={row.subject}
              onChange={event => patch({ subject: event.target.value })} /></label>
            <label className="min-w-0">Date<Input type="date" value={row.date} onChange={event => patch({ date: event.target.value })} /></label>
            {row.kind !== 'sessions' && <label>Priority<Select value={row.priority}
              onChange={event => patch({ priority: event.target.value as AiDraft['priority'] })}>
              <option>High</option><option>Medium</option><option>Low</option></Select></label>}
          </div>;
        })}
      </>}
      {(error || (!rows.length && message)) && <p role="alert" className="text-danger-text">{error || message}</p>}
    </div>
  </Modal>;
}
