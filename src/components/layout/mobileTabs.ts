import type { MobileShortcut } from '@/types/scheduler';
import type { getWorkspacePages } from './workspacePages';

type WorkspacePage = ReturnType<typeof getWorkspacePages>[number];
type ShortcutPage = WorkspacePage & { id: MobileShortcut };

const shortcutLimit = 4;
const defaultShortcuts: MobileShortcut[] = ['dashboard', 'attendance', 'todos', 'focus'];

export function getMobileShortcutPages(pages: WorkspacePage[]) {
  return pages.filter((page): page is ShortcutPage => page.id !== 'settings');
}

export function getMobileTabs(pages: ShortcutPage[], saved: unknown) {
  const byId = new Map(pages.map((page) => [page.id, page]));
  const defaults = defaultShortcuts.filter((id) => byId.has(id));
  if (byId.has('syllabus')) defaults.splice(shortcutLimit - 1, 0, 'syllabus');
  else defaults.push('timetable');

  const order = new Set<MobileShortcut>([
    ...(Array.isArray(saved) ? saved.filter((id) => byId.has(id)) : []),
    ...defaults,
    ...byId.keys(),
  ]);
  return [...order].flatMap((id) => byId.get(id) ?? []).slice(0, shortcutLimit);
}
