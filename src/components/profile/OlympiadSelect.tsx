import { Select } from '@/components/ui/Primitives';
import { olympiadPresets } from '@/services/olympiadPresets';

export function olympiadCode(value: string) {
  const code = value.trim().toUpperCase();
  if (code === 'NSJES') return 'NSEJS';
  return olympiadPresets.find((exam) => exam.code === code)?.code ?? '';
}

export function OlympiadSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <label className="block min-w-0 text-sm font-semibold">Olympiad (optional)
    <Select aria-label="Olympiad (optional)" className="mt-1" value={olympiadCode(value)} onChange={(event) => onChange(event.target.value)}>
      <option value="">Choose an Olympiad</option>
      {olympiadPresets.map(({ code, name }) => <option key={code} value={code}>{code} · {name}</option>)}
    </Select>
    <span className="mt-1 block text-xs font-normal text-text-secondary">Suggests the matching syllabus preset.</span>
  </label>;
}
