import { useState } from 'react';
import { useAutoSave } from '@/hooks/useAutoSave';
import { SecretField } from '@/components/ui/SecretField';
import { useAccount } from '@/store/AccountContext';
import { getGeminiKey, saveGeminiKey } from '@/services/geminiKey';

export function GeminiKeyEditor({ disabled }: { disabled?: boolean }) {
  const userId = useAccount()?.session.user.id;
  const [key, setKey] = useState(() => getGeminiKey(userId));
  const [notice, setNotice] = useState<{ message: string; error?: boolean }>();

  const { queue, flush } = useAutoSave();
  const persist = (value: string) => {
    try {
      saveGeminiKey(value, userId);
      setNotice({ message: value.trim() ? 'Gemini API key saved.' : 'Gemini API key removed.' });
    } catch {
      setNotice({ message: 'Browser storage is unavailable. Allow site storage to save your key.', error: true });
    }
  };

  return (
    <div className="space-y-2">
      <SecretField label="Gemini API key" value={key} disabled={disabled} autoComplete="off" maxLength={256}
        onBlur={() => flush('gemini')} onChange={(event) => {
          const value = event.target.value;
          setKey(value);
          queue('gemini', () => persist(value));
          setNotice(undefined);
        }} />
      <p className="text-xs text-text-secondary">Optional. A saved key stays in this browser and is sent directly to Google.</p>
      {notice && <p role={notice.error ? 'alert' : 'status'} className={notice.error ? 'text-sm text-danger-text' : 'text-sm text-success-text'}>
        {notice.message}
      </p>}
    </div>
  );
}
