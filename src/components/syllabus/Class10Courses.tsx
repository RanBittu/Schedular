import { Select } from '@/components/ui/Primitives';
import { useScheduler } from '@/store/SchedulerContext';
import type { Class10CoursePreferences } from '@/types/scheduler';

export function Class10Courses({ onChange }: { onChange?: () => void }) {
  const { activeStudent, updateStudentProfile } = useScheduler();

  return <Class10CourseFields value={activeStudent} onChange={(courses) => {
    updateStudentProfile(activeStudent.id, courses);
    onChange?.();
  }} />;
}

export function Class10CourseFields({ value, onChange }: {
  value: Class10CoursePreferences;
  onChange: (courses: Class10CoursePreferences) => void;
}) {
  return <fieldset className="w-full min-w-0 rounded-xl border border-border-subtle bg-bg-card px-3 pb-3 pt-1">
    <legend className="px-1 text-sm font-bold">Class 10 language courses</legend>
    <p className="mb-2 text-sm text-text-secondary">Choices save to your profile and update the Class 10 preset.</p>
    <div className="grid gap-2 min-[480px]:grid-cols-2">
      <label className="block min-w-0 text-sm font-semibold">Hindi course
        <Select className="mt-1" value={value.class10HindiCourse === 'a' ? 'a' : 'b'} onChange={(event) => onChange({ class10HindiCourse: event.target.value === 'a' ? 'a' : 'b' })}>
          <option value="a">Course A (002)</option>
          <option value="b">Course B (085)</option>
        </Select>
      </label>
      <label className="block min-w-0 text-sm font-semibold">English course
        <Select className="mt-1" value={value.class10EnglishCourse === 'communicative' ? 'communicative' : 'language-literature'}
          onChange={(event) => onChange({ class10EnglishCourse: event.target.value === 'communicative' ? 'communicative' : 'language-literature' })}>
          <option value="language-literature">Language and Literature (184)</option>
          <option value="communicative">Communicative (101)</option>
        </Select>
      </label>
    </div>
  </fieldset>;
}
