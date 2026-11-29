import type { SupabaseClient } from '@supabase/supabase-js';
import type { AiProvider, AppSettings } from '@/types/scheduler';
import { defaultPreference, requestSchedule, ScheduleTimeoutError, type ScheduleInput } from '../../supabase/functions/_shared/providers';

export { customEndpoint, defaultPreference, providers, ScheduleTimeoutError } from '../../supabase/functions/_shared/providers';

export interface ScheduleAi {
  extract: (input: ScheduleInput, signal?: AbortSignal) => Promise<unknown>;
}

async function invokeAi<T>(client: SupabaseClient, body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const { data, error } = await client.functions.invoke<T>('schedule-ai', { body, signal });
  if (error) {
    const response = error.context instanceof Response ? error.context : undefined;
    const details = await response?.json().catch(() => null);
    if (body.action === 'extract' && (response?.status === 504 || details?.code === 'SCHEDULE_AI_TIMEOUT' ||
      /^(signal timed out|the operation timed out)\.?$/i.test(details?.error ?? ''))) {
      throw new ScheduleTimeoutError();
    }
    throw new Error(details?.error ?? error.message);
  }
  if (!data) throw new Error('No response from the schedule service.');
  return data;
}

export function localAiKey(settings: AppSettings, provider: AiProvider) {
  return settings.aiKeys?.[provider] ?? (provider === 'gemini' ? settings.geminiApiKey : '');
}

export function saveCloudAiKey(client: SupabaseClient, provider: AiProvider, key: string | null, endpoint?: string) {
  return invokeAi<{ configured: boolean }>(client, { action: 'key', provider, key, endpoint });
}

export function cloudAiProviders(client: SupabaseClient) {
  return invokeAi<{ providers: AiProvider[] }>(client, { action: 'status' });
}

function geminiStorageKey(userId: string) {
  return `scheduler_gemini_key_v1:${userId}`;
}

export function getBrowserGeminiKey(userId: string): string {
  try { return localStorage.getItem(geminiStorageKey(userId)) ?? ''; }
  catch { return ''; }
}

export function saveBrowserGeminiKey(userId: string, key: string) {
  if (key) localStorage.setItem(geminiStorageKey(userId), key);
  else localStorage.removeItem(geminiStorageKey(userId));
}

export function getScheduleAi(settings: AppSettings, account?: { client: SupabaseClient; geminiKey: string }): ScheduleAi | undefined {
  const preference = settings.ai ?? defaultPreference;
  if (preference.provider === 'gemini') {
    const key = (account?.geminiKey ?? localAiKey(settings, 'gemini')).trim();
    return key ? { extract: (input, signal) => requestSchedule(preference, key, input, true, signal) } : undefined;
  }
  if (account) {
    return {
      extract: async (input, signal) => {
        const { rows } = await invokeAi<{ rows: unknown }>(account.client, { action: 'extract', preference, input }, signal);
        return rows;
      },
    };
  }
  const key = localAiKey(settings, preference.provider).trim();
  if (!key) return undefined;
  if (preference.provider === 'custom' && settings.localAiEndpoint !== preference.endpoint) return undefined;
  return { extract: (input, signal) => requestSchedule(preference, key, input, true, signal) };
}
