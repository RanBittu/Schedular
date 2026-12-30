import { DraftModal, useAiWorkspace } from '@/components/ai/AiDrafts';
import { Button } from '@/components/ui/Primitives';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Search, X } from 'lucide-react';
import { useScheduler } from '@/store/SchedulerContext';
import { useAccount } from '@/store/AccountContext';
import { useTheme } from '@/store/ThemeContext';
import { cn } from '@/utils/cn';
import { buildWorkspaceSearch, searchWorkspace, type SearchResult } from './workspaceSearch';

const pageSize = 24;

export function UniversalSearch({ onSelect }: { onSelect: (destination: SearchResult['destination']) => void }) {
  const workspace = useScheduler();
  const ai = useAiWorkspace();
  const [draftKey, setDraftKey] = useState('');
  const { isDark } = useTheme();
  const signedIn = Boolean(useAccount());
  const { db, activeStudent, useCase, plannerModes, hasAcademicTracking, workspaceLabels, studentStudyDays,
    studentTests, studentAttendance, studentFocusSessions, categories, isolated, importLocalData, today } = workspace;
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [limit, setLimit] = useState(pageSize);
  const container = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const resultsId = useId();
  const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';

  const index = useMemo(() => buildWorkspaceSearch({
    db, activeStudent, useCase, plannerModes, hasAcademicTracking, workspaceLabels, studentStudyDays,
    studentTests, studentAttendance, studentFocusSessions, categories, isolated, importLocalData, today,
  }, isDark, signedIn), [db, activeStudent, useCase, plannerModes, hasAcademicTracking, workspaceLabels, studentStudyDays,
    studentTests, studentAttendance, studentFocusSessions, categories, isolated, importLocalData, today, isDark, signedIn]);
  const results = useMemo(() => open ? searchWorkspace(index, query) : [], [index, open, query]);

  useEffect(() => {
    const onShortcut = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || document.querySelector('dialog[open]')) return;
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        input.current?.focus();
        input.current?.select();
        setOpen(true);
      }
    };
    const onOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false);
    };
    window.addEventListener('keydown', onShortcut);
    document.addEventListener('pointerdown', onOutside);
    return () => {
      window.removeEventListener('keydown', onShortcut);
      document.removeEventListener('pointerdown', onOutside);
    };
  }, []);

  const updateQuery = (value: string) => {
    setQuery(value);
    setLimit(pageSize);
    setOpen(true);
  };

  const select = (destination: SearchResult['destination']) => {
    input.current?.focus({ preventScroll: true });
    setQuery('');
    setLimit(pageSize);
    setOpen(false);
    onSelect(destination);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (!open) {
      if (event.target === input.current && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
        event.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      input.current?.focus();
      setOpen(false);
    } else if (event.key === 'Enter' && event.target === input.current && results[0]) {
      event.preventDefault();
      select(results[0].destination);
    } else if ((event.key === 'Home' || event.key === 'End') && event.target !== input.current) {
      const buttons = container.current?.querySelectorAll<HTMLButtonElement>('[data-search-result]');
      if (!buttons?.length) return;
      event.preventDefault();
      buttons[event.key === 'Home' ? 0 : buttons.length - 1].focus();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const buttons = Array.from(container.current?.querySelectorAll<HTMLButtonElement>('[data-search-result]') ?? []);
      if (!buttons.length) return;
      event.preventDefault();
      const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === 'ArrowDown' ? buttons[current + 1] : buttons[current === -1 ? buttons.length - 1 : current - 1];
      (next ?? input.current)?.focus();
    }
  };

  return <>
    {ai.available && draftKey === ai.key && <DraftModal initial={query} dump={false} close={() => setDraftKey('')} />}
    <div ref={container} className="topbar-search relative min-w-0 flex-1" onKeyDown={onKeyDown}
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 hidden size-4 -translate-y-1/2 text-text-secondary min-[360px]:block" />
    <input type="text" ref={input} value={query} aria-label="Universal Search"
      aria-controls={open ? resultsId : undefined} aria-keyshortcuts="Control+K Meta+K"
      autoComplete="off" placeholder="Search…"
      onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onChange={(event) => updateQuery(event.target.value)}
      className={cn('topbar-search-input min-h-11 w-full rounded-full py-2 pl-2.5 text-base min-[360px]:pl-10 sm:text-sm',
        query ? 'pr-12' : 'pr-2 xl:pr-16')} />
    {query ? <button type="button" aria-label="Clear search" onClick={() => { updateQuery(''); input.current?.focus(); }}
      className="absolute right-1 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full text-text-secondary hover:bg-bg-card">
      <X size={15} aria-hidden="true" />
    </button> : <kbd aria-hidden="true" className="topbar-shortcut pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 xl:inline">{shortcut}</kbd>}

    {open && <div id={resultsId} className="topbar-popover absolute left-0 top-full z-30 mt-2 max-h-[55dvh] w-[min(34rem,calc(100vw-1.5rem))] overflow-y-auto overscroll-contain p-2 lg:max-h-[65dvh]"
      aria-label="Search results">
      {ai.available && <Button variant="ghost" data-search-result onClick={() => {
        setOpen(false);
        setDraftKey(ai.key);
      }}>AI Quick Add</Button>}
      <p role="status" className="px-2.5 py-1.5 text-xs font-semibold text-text-secondary">
        {query.trim() ? results.length ? results.length + (results.length === 1 ? ' result' : ' results') : 'No matches. Try a category, date, note or profile name.' : 'Quick actions and workspace pages'}
      </p>
      {results.slice(0, limit).map(({ id, title, detail, group, destination, icon: Icon }) => (
        <button key={id} type="button" data-search-result onClick={() => select(destination)}
          className="topbar-result flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left focus-visible:outline-offset-[-2px]">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-success-bg text-success-text"><Icon size={16} aria-hidden="true" /></span>
          <span className="min-w-0 flex-1">
            <span className="block break-words text-sm font-semibold text-text-primary">{title}</span>
            {detail && <span className="block truncate text-xs text-text-secondary">{detail}</span>}
          </span>
          <span className="max-w-[6.75rem] shrink-0 text-right text-xs text-text-secondary">{group}</span>
        </button>
      ))}
      {results.length > limit && <button type="button" data-search-result
        onClick={() => {
          setLimit(limit + pageSize);
          requestAnimationFrame(() => container.current?.querySelectorAll<HTMLButtonElement>('[data-search-result]')[limit + Number(ai.available)]?.focus());
        }}
        className="topbar-result min-h-11 w-full rounded-xl text-sm font-semibold text-success-text">Show more results</button>}
    </div>}
  </div></>;
}
