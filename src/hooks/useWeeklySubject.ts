import { useMemo, useState } from 'react';
import { subjectKey } from '@/services/subjectCategories';
import type { StudyDayItem } from '@/types/scheduler';

export function useWeeklySubject(subjects: string[], sessions: StudyDayItem[]) {
  const [selection, setSelection] = useState<string>();
  const byKey = useMemo(() => {
    const options = new Map<string, string>();
    for (const subject of [...subjects, ...sessions.map((item) => item.subject)]) {
      const key = subjectKey(subject);
      if (!options.has(key)) options.set(key, subject.trim());
    }
    return options;
  }, [subjects, sessions]);

  const selectedKey = selection !== undefined && byKey.has(selection)
    ? selection
    : sessions.length ? subjectKey(sessions[0].subject) : byKey.keys().next().value;
  const filteredSessions = useMemo(
    () => sessions.filter((item) => subjectKey(item.subject) === selectedKey),
    [sessions, selectedKey],
  );

  return {
    value: selectedKey ?? '',
    onChange: setSelection,
    options: Array.from(byKey, ([value, subject]) => ({ value, label: subject || 'Uncategorized' })),
    selectedSubject: byKey.get(selectedKey ?? '') ?? '',
    filteredSessions,
  };
}
