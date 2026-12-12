import { createContext, useContext, useEffect } from 'react';
import type { ActiveView } from '@/types/scheduler';
import type { Weekday } from '@/types/timetable';

export type SearchRequest =
  | { view: ActiveView; kind: 'section'; id: string; academic?: boolean }
  | { view: 'planner' | 'todos'; kind: 'add' }
  | { view: 'planner' | 'todos'; kind: 'record'; id: string; date: string }
  | { view: 'planner' | 'timetable'; kind: 'date'; date: string }
  | { view: 'tests'; kind: 'record'; id: string; date: string; academic: boolean }
  | { view: 'tests'; kind: 'add' | 'scorecard' | 'export' }
  | { view: 'attendance'; kind: 'record'; id: string }
  | { view: 'focus'; kind: 'log'; id?: string }
  | { view: 'timetable'; kind: 'slot'; id: string; day: Weekday }
  | { view: 'timetable'; kind: 'preset'; id: string }
  | { view: 'timetable'; kind: 'manage-presets' | 'save-preset' | 'add-row' | 'duplicate' };

type RequestFor<T extends ActiveView, R extends SearchRequest = SearchRequest> =
  R extends SearchRequest ? T extends R['view'] ? R : never : never;

export const SearchNavigationContext = createContext<{
  request: SearchRequest | null;
  complete: (request: SearchRequest) => void;
}>({ request: null, complete: () => {} });

export function openSearchSection(id: string) {
  const element = document.getElementById(id);
  if (!element) return;
  element.focus({ preventScroll: true });
  element.scrollIntoView({ block: 'nearest' });
}

export function useSearchRequest<T extends ActiveView>(view: T, handle: (request: RequestFor<T>) => boolean | void) {
  const { request, complete } = useContext(SearchNavigationContext);
  useEffect(() => {
    if (request?.view === view && handle(request as RequestFor<T>) !== false) complete(request);
  }, [request, view, handle, complete]);
}
