import { useState } from 'react';
import { ApiKeyField } from '@/components/ui/ApiKeyField';
import { Button } from '@/components/ui/Primitives';
import { useGeminiKey } from '@/store/GeminiKeyContext';

export function GeminiKeyEditor({ disabled }: { disabled?: boolean }) {
  const gemini = useGeminiKey();
  const [draft, setDraft] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>();

  const save = async () => {
    const value = draft?.trim();
    if (!value || saving) return;
    setSaving(true);
    try {
      await gemini.save(value);
      setDraft(undefined);
      setNotice({ text: 'Gemini API key saved.' });
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : 'Could not save the Gemini API key.', error: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-2 rounded-2xl border border-border-subtle bg-bg-card p-3 sm:p-4">
      <ApiKeyField label="Gemini API key" value={draft ?? gemini.key} disabled={saving || disabled}
        placeholder="Optional for AI extraction" onChange={(value) => { setDraft(value); setNotice(undefined); }} />
      <Button size="sm" variant="outline" type="button" disabled={!draft?.trim() || saving || disabled} onClick={() => void save()}>
        {saving ? 'Saving…' : 'Save API key'}
      </Button>
      {notice && <p role={notice.error ? 'alert' : 'status'}
        className={notice.error ? 'break-words text-xs text-danger-text' : 'text-xs text-success-text'}>{notice.text}</p>}
    </div>
  );
}
