import type { SchedulerDatabase } from '@/types/scheduler';

type Fields = Record<string, unknown>;
type IdentifiedRecord = Fields & { id: string };

function isObject(value: unknown): value is Fields {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function isRecordList(value: unknown): value is IdentifiedRecord[] {
  return Array.isArray(value) && value.every((entry) => isObject(entry) && typeof entry.id === 'string');
}

function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, index) => equal(item, b[index]));
  if (!isObject(a) || !isObject(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) => equal(a[key], b[key]));
}

function byId(list: unknown) {
  return new Map((isRecordList(list) ? list : []).map((entry) => [entry.id, entry]));
}

// Revert the fields touched by one action while retaining later edits and sync results.
function revert(before: unknown, after: unknown, current: unknown): unknown {
  if (equal(before, after) || equal(current, before)) return current;
  if (equal(current, after)) return before;
  if (isRecordList(before ?? []) && isRecordList(after ?? []) && isRecordList(current ?? [])) {
    const prior = byId(before);
    const changed = byId(after);
    const live = byId(current);
    for (const id of new Set([...prior.keys(), ...changed.keys()])) {
      const restored = revert(prior.get(id), changed.get(id), live.get(id)) as IdentifiedRecord | undefined;
      if (restored) live.set(id, restored);
      else live.delete(id);
    }
    return [...live.values()];
  }
  if (isObject(before) && isObject(after) && isObject(current)) {
    const result = { ...current };
    for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
      const value = revert(before[key], after[key], current[key]);
      if (value === undefined) delete result[key];
      else Object.defineProperty(result, key, { value, enumerable: true, configurable: true, writable: true });
    }
    return result;
  }
  return current;
}


export function undoWorkspace(before: SchedulerDatabase, after: SchedulerDatabase, current: SchedulerDatabase): SchedulerDatabase {
  return revert(before, after, current) as SchedulerDatabase;
}
