import { SectionHeading } from '@/components/ui/SectionHeading';
import { useAutoSave } from '@/hooks/useAutoSave';
import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus, RotateCcw, Tags, Trash2 } from 'lucide-react';
import { RequiredMark, Badge, Button, Card, Input, Modal, Select } from '@/components/ui/Primitives';
import { useScheduler } from '@/store/SchedulerContext';
import { countSubjectLinks, getSubjectCatalog, isLanguageSubject, normalizeCategoryName, subjectKey } from '@/services/subjectCategories';
import { subjectColors } from '@/utils/subjectColors';
import { plainText } from '@/utils/plainText';
import type { SubjectCategory } from '@/types/scheduler';

function CategoryEditor({ item, onSave, onCancel }: {
  item?: SubjectCategory; onSave: (category: SubjectCategory, isEditing: boolean) => string | undefined; onCancel?: () => void;
}) {
  const { workspaceLabels, useCase } = useScheduler();
  const [name, setName] = useState(item?.name ?? '');
  const [color, setColor] = useState(item?.color ?? subjectColors[0].hex);
  const [code, setCode] = useState(item?.code ?? '');
  const [language, setLanguage] = useState(Boolean(item && isLanguageSubject(item)));
  const [error, setError] = useState('');
  const noun = workspaceLabels.category.toLowerCase();
  const { queue, flush } = useAutoSave();
  const persist = (draft: { name: string; color: string; code: string; language: boolean }) => {
    const nameValue = normalizeCategoryName(draft.name);
    if (!nameValue) { setError(`Enter a ${noun} name.`); return false; }
    const failure = onSave({
      ...item, id: item?.id ?? crypto.randomUUID(), active: item?.active ?? true,
      name: nameValue, color: draft.color, code: plainText(draft.code) || undefined,
      language: useCase === 'study' ? draft.language : item?.language,
    }, Boolean(item));
    setError(failure ?? '');
    if (!failure && !item) { setName(''); setCode(''); setLanguage(false); }
    return !failure;
  };
  const change = (draft: { name: string; color: string; code: string; language: boolean }) => {
    setName(draft.name);
    setColor(draft.color);
    setCode(draft.code);
    setLanguage(draft.language);
    setError('');
    if (item) queue('category', () => persist(draft));
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (item) {
      queue('category');
      if (persist({ name, color, code, language })) onCancel?.();
    } else {
      persist({ name, color, code, language });
    }
  };

  return (
    <form onSubmit={save} onBlur={(event) => {
      if (item && !event.currentTarget.contains(event.relatedTarget)) flush('category');
    }} className="space-y-3 rounded-xl border border-border-subtle bg-bg-elevated p-3">
      <div className="grid gap-2 sm:grid-cols-[2fr_1fr]">
        <label className="min-w-0 text-xs font-semibold">{workspaceLabels.category} name<RequiredMark />
          <Input className="mt-1" value={name} required maxLength={100} onChange={(event) => change({ name: event.target.value, code, color, language })} />
        </label>
        <label className="min-w-0 text-xs font-semibold">Target or code (optional)
          <Input className="mt-1" value={code} maxLength={60} onChange={(event) => change({ name, code: event.target.value, color, language })} />
        </label>
      </div>
      {useCase === 'study' && <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
        <input type="checkbox" className="size-4 accent-accent-primary" checked={language}
          onChange={(event) => change({ name, code, color, language: event.target.checked })} /> Language subject
      </label>}
      <fieldset>
        <legend className="text-xs font-semibold">Badge color</legend>
        <div className="flex flex-wrap gap-0.5">
          {subjectColors.map(({ name: label, hex }) => <button type="button" aria-label={label} title={label} aria-pressed={color === hex}
            className="grid size-11 place-items-center rounded-full hover:bg-bg-card" key={hex} onClick={() => change({ name, code, color: hex, language })}>
            <span className={`size-6 rounded-full border border-black/15 ${color === hex ? 'ring-2 ring-text-primary ring-offset-2 ring-offset-bg-elevated' : ''}`} style={{ backgroundColor: hex }} />
          </button>)}
        </div>
      </fieldset>
      {error && <p role="alert" className="text-sm text-danger-text">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {!item && <Button type="submit" disabled={!normalizeCategoryName(name)}><Plus size={16} /> Add {workspaceLabels.category}</Button>}
        {onCancel && <Button type="button" variant="outline" onClick={() => {
          queue('category');
          if (persist({ name, color, code, language })) onCancel();
        }}>Done</Button>}
      </div>
    </form>
  );
}

export function SubjectManager() {
  const { activeStudent, db, categories, useCase, workspaceLabels, changeCategory } = useScheduler();
  const [editing, setEditing] = useState<string>();
  const [deleting, setDeleting] = useState<string>();
  const [replacement, setReplacement] = useState('');
  const [notice, setNotice] = useState('');
  const selected = categories.find(({ id }) => id === deleting);
  const links = selected ? countSubjectLinks(db, activeStudent.id, selected.name) : 0;
  const noun = workspaceLabels.category.toLowerCase();
  const catalog = getSubjectCatalog(db, activeStudent.id, useCase);
  const alternatives = categories.filter((category) => category.id !== deleting && category.active);

  const save = (category: SubjectCategory, isEditing: boolean) => {
    if (catalog.some((item) => item.id !== category.id && subjectKey(item.name) === subjectKey(category.name))) {
      return `A ${noun} with this name already exists.`;
    }
    changeCategory({ type: 'save', category, editing: isEditing });
    setNotice(isEditing ? `${category.name} updated.` : `${category.name} added.`);
  };

  const remove = (replacementId?: string) => {
    if (!selected) return;
    changeCategory({ type: 'delete', id: selected.id, replacementId });
    setNotice(`${selected.name} deleted.`);
    setDeleting(undefined);
  };

  return (
    <Card id="workspace-categories" tabIndex={-1} className="space-y-4 p-4 sm:p-5">
      <SectionHeading title={`Manage ${workspaceLabels.categories.toLowerCase()}`} icon={Tags}
        detail="Dropdowns follow this order. Hidden entries stay in your history." />
      <CategoryEditor onSave={save} />
      <ul className="space-y-2">
        {categories.map((item, index) => <li key={item.id} id={`category-${item.id}`} tabIndex={-1} className="rounded-xl border border-border-subtle bg-bg-main p-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex min-w-0 flex-1 basis-28 items-center gap-2 px-1">
              <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
              <div className="min-w-0">
                <p className="break-words text-sm font-bold">{item.name}</p>
                {item.code && <p className="break-words text-xs text-text-muted">{item.code}</p>}
              </div>
              {useCase === 'study' && isLanguageSubject(item) && <Badge tone="neutral">Language</Badge>}
              <Badge tone={item.active ? 'sage' : 'neutral'} className="shrink-0">{item.active ? 'Active' : 'Hidden'}</Badge>
            </div>
            <div className="flex flex-wrap gap-0.5">
              <Button type="button" size="sm" variant="ghost" aria-label={`Move ${item.name} up`} title="Move up" disabled={index === 0}
                onClick={() => { changeCategory({ type: 'move', id: item.id, direction: -1 }); setNotice(`${item.name} moved up.`); }}><ArrowUp size={16} /></Button>
              <Button type="button" size="sm" variant="ghost" aria-label={`Move ${item.name} down`} title="Move down" disabled={index === categories.length - 1}
                onClick={() => { changeCategory({ type: 'move', id: item.id, direction: 1 }); setNotice(`${item.name} moved down.`); }}><ArrowDown size={16} /></Button>
              <Button type="button" size="sm" variant="outline" aria-label={`Edit ${item.name}`} title="Edit" aria-expanded={editing === item.id}
                onClick={() => setEditing(editing === item.id ? undefined : item.id)}><Pencil size={14} /> Edit</Button>
              <Button type="button" size="sm" variant="ghost" aria-label={`${item.active ? 'Hide' : 'Show'} ${item.name}`} title={item.active ? 'Hide' : 'Show'}
                onClick={() => { changeCategory({ type: 'toggle', id: item.id }); setNotice(`${item.name} is now ${item.active ? 'hidden' : 'active'}.`); }}>{item.active ? <EyeOff size={16} /> : <Eye size={16} />}</Button>
              <Button type="button" size="sm" variant="ghost" aria-label={`Delete ${item.name}`} title="Delete"
                onClick={() => { setDeleting(item.id); setReplacement(''); }}><Trash2 size={16} className="text-danger-text" /></Button>
            </div>
          </div>
          {editing === item.id && <div className="mt-2"><CategoryEditor item={item} onSave={save} onCancel={() => setEditing(undefined)} /></div>}
        </li>)}
      </ul>
      <Button type="button" variant="outline" className="whitespace-normal" onClick={() => {
        changeCategory({ type: 'restore' });
        setNotice(`${workspaceLabels.defaults} restored.`);
      }}><RotateCcw size={16} className="shrink-0" />Restore {workspaceLabels.defaults}</Button>
      {notice && <p role="status" className="text-sm text-success-text">{notice}</p>}

      {selected && <Modal open onClose={() => setDeleting(undefined)} title={`Delete ${selected.name}?`}>
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">{links
            ? `${links} linked ${links === 1 ? 'entry uses' : 'entries use'} this ${noun}. This can include schedule items, scores, archived planner entries, tasks, and focus sessions. Reassign them or delete them permanently.`
            : `This ${noun} will be permanently removed.`}</p>
          {links > 0 && alternatives.length > 0 && <label className="block text-sm font-semibold">Reassign linked entries to
            <Select className="mt-1" value={replacement} onChange={(event) => setReplacement(event.target.value)}>
              <option value="">Choose a {noun}</option>
              {alternatives.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </Select>
          </label>}
          <div className="flex flex-wrap gap-2">
            {links > 0 && alternatives.length > 0 && <Button type="button" disabled={!replacement} onClick={() => remove(replacement)}>Reassign and delete</Button>}
            <Button type="button" variant="danger" onClick={() => remove()}>{links ? 'Delete with linked entries' : 'Delete permanently'}</Button>
            <Button type="button" variant="outline" onClick={() => setDeleting(undefined)}>Cancel</Button>
          </div>
        </div>
      </Modal>}
    </Card>
  );
}
