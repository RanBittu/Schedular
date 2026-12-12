import type { SubjectCategory, UseCase } from '@/types/scheduler';
import type { TimetableColor, TimetableMode, TimetableSchedule, TimetableSlot, Weekday, WeeklyTimetable } from '@/types/timetable';
import { emptyTimetable, periodMinutes, slotLabel, timetableDays, weekdays } from './timetable';

export const timetableModes = {
  study: {
    modeLabel: 'Student Timetable Mode', subtitle: 'Student Academic Timetable',
    period: 'Academic year', group: 'Subject', topic: 'Chapter / Topic', notes: 'Teacher / Room',
    kind: 'Slot Type', kinds: ['Lecture', 'Lab', 'Self-Study', 'Revision', 'Mock Test', 'Break'],
    summary: 'Weekly hours by subject', dailySummary: 'Daily hours by subject', breakdown: 'Class vs. Self-Study',
    presets: [{ id: 'school-week', label: 'School/Coaching Week' }, { id: 'exam-revision', label: 'Exam Revision Timetable' }],
  },
  work: {
    modeLabel: 'Work Timetable Mode', subtitle: 'Work & Sprint Timetable',
    period: 'Sprint / Planning period', group: 'Project / Department', topic: 'Task / Meeting Title',
    notes: 'Location / Meeting Link / Owner', kind: 'Slot Tag',
    kinds: ['Deep Work', 'Team Sync', 'Client Call', 'Admin', 'Break'],
    summary: 'Weekly hours by project', dailySummary: 'Daily hours by project', breakdown: 'Deep Work vs. Meetings',
    presets: [{ id: 'workweek', label: 'Mon–Fri 9-to-6 Workweek' }, { id: 'focus-meetings', label: 'Focus & Meeting Split Timetable' }],
  },
  personal: {
    modeLabel: 'Personal Timetable Mode', subtitle: 'Personal Routine Timetable',
    period: 'Planning period', group: 'Focus Category', topic: 'Goal / Task Note', notes: 'Notes',
    kind: 'Focus Category', kinds: ['Client Work', 'Creative/Build', 'Fitness/Health', 'Learning', 'Errands', 'Rest'],
    summary: 'Time allocation by focus category', dailySummary: 'Daily hours by focus category', breakdown: '',
    presets: [{ id: 'balanced-week', label: '7-Day Balanced Timetable' }, { id: 'weekend', label: 'Weekend Productivity Timetable' }],
  },
} as const;

export type TimetablePreset = typeof timetableModes[TimetableMode]['presets'][number];

export const timetableModeFor = (useCase: UseCase): TimetableMode => useCase === 'custom' ? 'personal' : useCase;

export function timetableFor(timetable: WeeklyTimetable | undefined, mode: TimetableMode): TimetableSchedule {
  return (mode === 'study' ? timetable : timetable?.workspaceSchedules?.[mode]) ?? emptyTimetable;
}

export function saveTimetablePreset(schedule: TimetableSchedule, id: string, label: string): TimetableSchedule {
  const preset = { label, days: [...timetableDays(schedule)], rows: structuredClone(schedule.rows) };
  return { ...schedule, presetId: id, customPresets: { ...schedule.customPresets, [id]: preset } };
}

export function editTimetablePreset(schedule: TimetableSchedule, id: string, label: string, useCurrentSchedule: boolean): TimetableSchedule {
  const preset = schedule.customPresets?.[id];
  if (!preset) return schedule;
  const updated = useCurrentSchedule
    ? { label, days: [...timetableDays(schedule)], rows: structuredClone(schedule.rows) }
    : { ...preset, label };
  return { ...schedule, customPresets: { ...schedule.customPresets, [id]: updated } };
}

export function removeTimetablePreset(schedule: TimetableSchedule, id: string): TimetableSchedule {
  if (!schedule.customPresets?.[id]) return schedule;
  const customPresets = { ...schedule.customPresets };
  delete customPresets[id];
  return { ...schedule, customPresets, presetId: schedule.presetId === id ? undefined : schedule.presetId };
}

export function applyTimetablePreset(
  schedule: TimetableSchedule, mode: TimetableMode, id: string, categories: SubjectCategory[], period: string,
): TimetableSchedule {
  const custom = schedule.customPresets?.[id];
  if (custom) {
    return {
      ...schedule, days: [...custom.days], rows: structuredClone(custom.rows),
      presetId: id, academicSession: period,
    };
  }
  const builtIn = timetableModes[mode].presets.find((preset) => preset.id === id);
  if (!builtIn) return schedule;
  return { ...makeTimetablePreset(mode, builtIn.id, categories, period), customPresets: schedule.customPresets };
}

export function timetableKind(slot: TimetableSlot, mode: TimetableMode) {
  if (slot.kind) return slot.kind;
  if (mode === 'personal') return slot.label;
  const label = (slot.activityLabel || slot.label).toLowerCase();
  if (label.includes('break')) return 'Break';
  if (mode === 'work') return 'Admin';
  if (label.includes('self-study')) return 'Self-Study';
  if (label.includes('revision')) return 'Revision';
  if (label.includes('mock test')) return 'Mock Test';
  if (label.includes('lab')) return 'Lab';
  return slot.subjectId ? 'Lecture' : '';
}

export function timetableMetrics(timetable: TimetableSchedule, mode: TimetableMode, categories: SubjectCategory[], weekday?: Weekday) {
  const groups = new Map<string, { periods: number; minutes: number }>();
  const split = new Map<string, number>();
  const days = timetableDays(timetable).filter((day) => !weekday || day === weekday);
  for (const row of timetable.rows) {
    const minutes = periodMinutes(row);
    if (!(minutes > 0)) continue;
    for (const day of days) {
      const slot = row.slots[day];
      if (!slot) continue;
      const kind = timetableKind(slot, mode);
      const group = mode === 'personal' ? kind : slotLabel(slot, categories);
      if (group && kind !== 'Break') {
        const total = groups.get(group) ?? { periods: 0, minutes: 0 };
        groups.set(group, { periods: total.periods + 1, minutes: total.minutes + minutes });
      }
      const splitLabel = mode === 'study'
        ? ({ Lecture: 'Class', Lab: 'Class', 'Self-Study': 'Self-Study', Revision: 'Self-Study' } as Record<string, string>)[kind]
        : ({ 'Deep Work': 'Deep Work', 'Team Sync': 'Meetings / Sync', 'Client Call': 'Meetings / Sync' } as Record<string, string>)[kind];
      if (splitLabel) split.set(splitLabel, (split.get(splitLabel) ?? 0) + minutes);
    }
  }

  const total = [...groups.values()].reduce((sum, item) => sum + item.minutes, 0);
  const splitTotal = [...split.values()].reduce((sum, minutes) => sum + minutes, 0);
  const share = (minutes: number, denominator: number) => denominator ? Math.round(minutes / denominator * 100) : 0;
  const allocation = [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([label, entry]) => ({
    label, ...entry, share: share(entry.minutes, total),
  }));
  const splitLabels = mode === 'study' ? ['Class', 'Self-Study'] : ['Deep Work', 'Meetings / Sync'];
  const breakdown = mode === 'personal' || !splitTotal ? [] : splitLabels.map((label) => ({
    label, minutes: split.get(label) ?? 0, share: share(split.get(label) ?? 0, splitTotal),
  }));
  return { allocation, breakdown };
}

type Block = [start: string, end: string, kind: string, topic: string, notes: string, color: TimetableColor];
const school: Block[] = [
  ['08:30', '09:20', 'Lecture', 'Core concepts', 'Main classroom', 'sage'],
  ['09:30', '10:20', 'Lab', 'Practical exercises', 'Lab / activity room', 'olive'],
  ['10:20', '10:40', 'Break', 'Morning break', '', 'cream'],
  ['11:00', '11:50', 'Lecture', 'Guided practice', 'Main classroom', 'clay'],
  ['16:00', '17:00', 'Self-Study', 'Homework and review', 'At home', 'sand'],
];
const revision: Block[] = [
  ['08:00', '09:30', 'Revision', 'Recall key formulas and definitions', '', 'sage'],
  ['10:00', '11:30', 'Mock Test', 'Timed past paper', '', 'clay'],
  ['15:00', '16:00', 'Self-Study', 'Review mistakes and make flashcards', '', 'sand'],
];
const workweek: Block[] = [
  ['09:00', '09:30', 'Team Sync', 'Daily stand-up', 'Team call', 'olive'],
  ['09:30', '12:00', 'Deep Work', 'Build sprint deliverable', 'Quiet block', 'sage'],
  ['12:00', '13:00', 'Break', 'Lunch', '', 'cream'],
  ['13:00', '15:00', 'Deep Work', 'Review and ship changes', '', 'sand'],
  ['15:00', '16:00', 'Client Call', 'Stakeholder review', 'Video call', 'clay'],
  ['16:00', '18:00', 'Admin', 'Inbox and tomorrow’s plan', '', 'olive'],
];
const workSplit: Block[] = [
  ['09:00', '11:45', 'Deep Work', 'Write proposal or prototype', 'Quiet block', 'sage'],
  ['11:45', '12:15', 'Team Sync', 'Handoff and blockers', 'Team call', 'olive'],
  ['13:00', '14:00', 'Client Call', 'Discovery and follow-ups', 'Meeting room', 'clay'],
  ['14:15', '16:30', 'Deep Work', 'Implement feedback', '', 'sand'],
];
const personal: Block[] = [
  ['07:00', '08:00', 'Fitness/Health', 'Walk or strength training', '', 'sage'],
  ['09:30', '11:30', 'Client Work', 'Finish a client deliverable', '', 'olive'],
  ['13:00', '14:00', 'Errands', 'Household basics', '', 'sand'],
  ['15:00', '16:30', 'Creative/Build', 'Build a portfolio piece', '', 'clay'],
  ['19:00', '20:00', 'Rest', 'Dinner and time offline', '', 'cream'],
];
const weekend: Block[] = [
  ['09:00', '10:00', 'Learning', 'Read and capture notes', '', 'olive'],
  ['10:30', '12:00', 'Creative/Build', 'Work on a personal project', '', 'clay'],
  ['14:00', '15:00', 'Errands', 'Shopping and weekly reset', '', 'sand'],
  ['17:00', '18:30', 'Rest', 'Time with family or friends', '', 'cream'],
];

export function makeTimetablePreset(mode: TimetableMode, presetId: TimetablePreset['id'], catalog: SubjectCategory[], period?: string): TimetableSchedule {
  const alternate = timetableModes[mode].presets[1].id === presetId;
  const days: Weekday[] = mode === 'study' ? weekdays.slice(0, alternate ? 5 : 6)
    : mode === 'work' ? weekdays.slice(0, 5) : alternate ? weekdays.slice(5) : [...weekdays];
  const blocks = mode === 'study' ? (alternate ? revision : school)
    : mode === 'work' ? (alternate ? workSplit : workweek) : (alternate ? weekend : personal);
  const activeCategories = catalog.filter(({ active }) => active);
  const workspaceDefaults = activeCategories.filter(({ defaultFor }) => defaultFor === mode);
  const categories = workspaceDefaults.length ? workspaceDefaults : activeCategories;
  return {
    days, academicSession: period, presetId,
    rows: blocks.map(([start, end, kind, topic, notes, color], rowIndex) => ({
      id: crypto.randomUUID(), start, end,
      slots: Object.fromEntries(days.map((day, dayIndex) => {
        const category = categories[(rowIndex + dayIndex) % categories.length];
        const relaxed = mode === 'personal' && !alternate && dayIndex >= 5 && kind === 'Client Work';
        const slotKind = relaxed ? 'Learning' : kind;
        const group = mode === 'personal' || kind === 'Break' ? undefined : category;
        return [day, {
          subjectId: group?.id, label: group?.name ?? (mode === 'work' && kind !== 'Break' ? 'Product' : slotKind),
          kind: slotKind, topic: relaxed ? 'Read and capture notes' : topic, notes, color,
          priority: mode === 'personal' ? (rowIndex === 1 && !relaxed ? 'High' : 'Medium') : undefined,
        } satisfies TimetableSlot];
      })),
    })),
  };
}
