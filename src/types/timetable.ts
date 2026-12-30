import type { SyllabusLink } from './syllabus';

export type Weekday = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';
export type TimetableColor =
  | 'sage' | 'olive' | 'cream' | 'sand' | 'clay'
  | 'peach' | 'rose' | 'gold' | 'teal' | 'sky' | 'lavender' | 'plum';

export type TimetableMode = 'study' | 'work' | 'personal';

export interface TimetableSlot {
  subjectId?: string;
  label: string;
  activityLabel?: string;
  topic: string;
  syllabusSelection?: SyllabusLink;
  kind?: string;
  priority?: 'Low' | 'Medium' | 'High';
  notes: string;
  color: TimetableColor;
}

export interface TimetableRow {
  position?: number;
  id: string;
  start: string;
  end: string;
  slots: Partial<Record<Weekday, TimetableSlot>>;
}

export interface CustomTimetablePreset {
  label: string;
  days: Weekday[];
  rows: TimetableRow[];
}

export interface TimetableSchedule {
  days?: Weekday[];
  /** Used by timetables saved before custom weeks. */
  includeSunday?: boolean;
  academicSession?: string;
  presetId?: string;
  rows: TimetableRow[];
  customPresets?: Record<string, CustomTimetablePreset>;
}

export interface WeeklyTimetable extends TimetableSchedule {
  workspaceSchedules?: Partial<Record<Exclude<TimetableMode, 'study'>, TimetableSchedule>>;
}
