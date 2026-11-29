import { useState } from 'react';
import { Button, Input } from '@/components/ui/Primitives';
import { useAccount } from '@/store/AccountContext';
import { getGeminiKey, saveGeminiKey } from '@/services/geminiKey';

export function GeminiKeyEditor({ disabled }: { disabled?: boolean }) {
  const userId = useAccount()?.session.user.id;
  const [key, setKey] = useState(() => getGeminiKey(userId));
  const [visible, setVisible] = useState(false);
  const [notice, setNotice] = useState<{ message: string; error?: boolean }>();

  return (
    <form className="space-y-2" onSubmit={(event) => {
      event.preventDefault();
      try {
        saveGeminiKey(key, userId);
        setKey(key.trim());
        setNotice({ message: key.trim() ? 'Gemini API key saved.' : 'Gemini API key removed.' });
      } catch {
        setNotice({ message: 'Browser storage is unavailable. Allow site storage to save your key.', error: true });
      }
    }}>
      <label className="block text-sm font-semibold">
        Gemini API key
        <Input className="mt-1" type={visible ? 'text' : 'password'} value={key} disabled={disabled}
          autoComplete="off" spellCheck={false} onChange={(event) => {
            setKey(event.target.value);
            setNotice(undefined);
          }} />
      </label>
      <p className="text-xs text-text-secondary">Optional. A saved key stays in this browser and is sent directly to Google.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={disabled}>Save key</Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setVisible(!visible)}>
          {visible ? 'Hide key' : 'Show key'}
        </Button>
      </div>
      {notice && <p role={notice.error ? 'alert' : 'status'} className={notice.error ? 'text-sm text-danger-text' : 'text-sm text-success-text'}>
        {notice.message}
      </p>}
    </form>
  );
}
