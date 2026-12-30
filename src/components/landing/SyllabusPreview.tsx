import { useState } from 'react';
import { BookOpenCheck, ChevronDown } from 'lucide-react';

const examples = [
  {
    id: 'english',
    label: 'Class 10 English',
    groups: [
      { title: 'First Flight', items: ['A Letter to God', 'Glimpses of India'] },
      { title: 'Writing', items: ['Formal letter', 'Analytical paragraph'] },
    ],
  },
  {
    id: 'upsc',
    label: 'UPSC General Studies',
    groups: [
      { title: 'Polity and governance', items: ['Constitution and rights', 'Parliament and executive'] },
      { title: 'Environment and ecology', items: ['Ecosystems and biodiversity', 'Climate change'] },
    ],
  },
];

export function SyllabusPreview() {
  const [selectedId, setSelectedId] = useState(examples[0].id);
  const [checked, setChecked] = useState<Record<string, string[]>>({
    english: ['A Letter to God'],
    upsc: ['Constitution and rights'],
  });
  const selected = examples.find(({ id }) => id === selectedId) ?? examples[0];
  const completed = checked[selected.id] ?? [];
  const total = selected.groups.reduce((count, group) => count + group.items.length, 0);

  return <section className="lp-syllabus-demo" aria-label="Sample syllabus checklist">
    <div className="lp-syllabus-demo-top">
      <span><BookOpenCheck size={17} aria-hidden="true" /> Try the checklist</span>
      <label className="lp-syllabus-demo-picker">
        <span className="sr-only">Sample syllabus</span>
        <select value={selected.id} onChange={(event) => setSelectedId(event.target.value)}>
          {examples.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
        <ChevronDown size={15} aria-hidden="true" />
      </label>
    </div>
    <div className="lp-syllabus-demo-progress">
      <div>
        <span>Syllabus readiness</span>
        <output aria-live="polite">{completed.length} / {total} · {Math.round(completed.length * 100 / total)}%</output>
      </div>
      <progress aria-label="Sample syllabus completion" max={total} value={completed.length} />
    </div>
    <div className="lp-syllabus-demo-groups">
      {selected.groups.map(({ title, items }) => <fieldset key={title}>
        <legend>{title}</legend>
        {items.map((item) => <label key={item}>
          <input type="checkbox" checked={completed.includes(item)} onChange={(event) => {
            const isChecked = event.target.checked;
            setChecked((previous) => {
              const current = previous[selected.id] ?? [];
              return { ...previous, [selected.id]: isChecked ? [...current, item] : current.filter((name) => name !== item) };
            });
          }} />
          <span>{item}</span>
        </label>)}
      </fieldset>)}
    </div>
  </section>;
}
