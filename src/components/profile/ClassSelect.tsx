import { Select } from '@/components/ui/Primitives';

const groups = {
  'School Classes': [
    'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10',
    'Class 11 (Science)', 'Class 11 (Commerce)', 'Class 11 (Arts)',
    'Class 12 (Science)', 'Class 12 (Commerce)', 'Class 12 (Arts)',
  ],
  'Competitive & Entrance Exam Prep': [
    'JEE (Main & Advanced)', 'NEET-UG', 'CUET', 'UPSC / Civil Services', 'GATE', 'CAT / MBA',
    'CLAT', 'NDA', 'CA Foundation / Inter', 'SSC / Banking', 'Olympiad / NTSE',
  ],
  'Higher Ed / General': ['Undergraduate / College', 'Postgraduate', 'Other / Self-Study'],
};

export function ClassSelect({ value, onChange, required }: {
  value: string; onChange: (value: string) => void; required?: boolean;
}) {
  const legacy = value && !Object.values(groups).flat().includes(value);
  return <label className="block text-sm font-semibold">Class / Exam Prep
    <Select aria-label="Class / Exam Prep" className="mt-1" required={required} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">Choose a class or exam</option>
      {legacy && <option value={value}>{value} (current)</option>}
      {Object.entries(groups).map(([label, options]) => <optgroup key={label} label={label}>
        {options.map((option) => <option key={option}>{option}</option>)}
      </optgroup>)}
    </Select>
  </label>;
}
