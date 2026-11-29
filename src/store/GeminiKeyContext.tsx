import { createContext, useContext, useState, type ReactNode } from 'react';
import { getBrowserGeminiKey, localAiKey, saveBrowserGeminiKey } from '@/services/ai';
import { useAccount } from '@/store/AccountContext';
import { useScheduler } from '@/store/SchedulerContext';

const GeminiKeyContext = createContext<{ key: string; save: (key: string) => Promise<void> } | undefined>(undefined);
export function GeminiKeyProvider({ children }: { children: ReactNode }) {
  const userId = useAccount()!.session.user.id;
  const [key, setKey] = useState(() => getBrowserGeminiKey(userId));

  const save = async (value: string) => {
    try { saveBrowserGeminiKey(userId, value); }
    catch { throw new Error('Browser storage is unavailable. Allow site storage to save your Gemini key.'); }
    setKey(value);
  };

  return <GeminiKeyContext.Provider value={{ key, save }}>{children}</GeminiKeyContext.Provider>;
}

export function useGeminiKey() {
  const cloud = useContext(GeminiKeyContext);
  const { db, updateSettings } = useScheduler();
  return cloud ?? {
    key: localAiKey(db.settings, 'gemini'),
    save: async (key: string) => updateSettings({ geminiApiKey: key, aiKeys: { ...db.settings.aiKeys, gemini: key } }),
  };
}
