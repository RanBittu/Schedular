import type { SupabaseClient } from '@supabase/supabase-js';
import type { ParsedScheduleRow } from '@/types/scheduler';
import { geminiMediaTypes, geminiModelHeader, geminiModels, geminiPayload, maxFileBytes, requestGemini } from '../../supabase/functions/_shared/gemini';

const maxAttempts = 3;
const initialDelayMs = 1500;

function mediaType(file: File) {
  if (geminiMediaTypes.includes(file.type)) return file.type;
  if (/\.pdf$/i.test(file.name)) return 'application/pdf';
  if (/\.png$/i.test(file.name)) return 'image/png';
  if (/\.jpe?g$/i.test(file.name)) return 'image/jpeg';
  if (/\.webp$/i.test(file.name)) return 'image/webp';
  throw new Error('Choose a PDF, PNG, JPEG, or WebP file.');
}

async function responseError(response: Response) {
  const body = await response.text();
  const data = await new Response(body).json().catch(() => undefined);
  const message = [data?.error?.message, data?.error, data?.message]
    .find((value) => typeof value === 'string' && value.length);
  return { error: new Error(message ?? `Gemini returned HTTP ${response.status}.`), code: data?.code };
}

function waitForRetry(ms: number, signal: AbortSignal) {
  signal.throwIfAborted();
  return new Promise<void>((resolve, reject) => {
    const cancel = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', cancel);
      resolve();
    }, ms);
    signal.addEventListener('abort', cancel, { once: true });
  });
}

async function requestWithRetry(
  send: (model: typeof geminiModels[number]) => Promise<Response>,
  signal: AbortSignal,
  onProgress?: (message: string) => void,
) {
  let lastError: Error | undefined;

  for (const [index, model] of geminiModels.entries()) {
    if (index) onProgress?.(`Trying ${model}…`);
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      signal.throwIfAborted();
      const response = await send(model);
      if (response.ok) return response;
      const { error, code } = await responseError(response);
      if (code === 'SCHEDULER_IMPORT_LIMIT') throw error;
      if (response.status === 404) { lastError = error; break; }
      if (response.status !== 503 && response.status !== 429) throw error;
      lastError = error;
      const willRetry = attempt < maxAttempts;
      const hasNextModel = index + 1 < geminiModels.length;
      if (willRetry || hasNextModel) {
        const reason = response.status === 503 ? 'Gemini server busy' : 'Gemini rate limit reached';
        onProgress?.(willRetry
          ? `${reason}, retrying (attempt ${attempt + 1}/${maxAttempts})…`
          : `${reason}. Waiting to try ${geminiModels[index + 1]}…`);
        await waitForRetry(initialDelayMs * 2 ** (attempt - 1), signal);
      }
    }
  }

  throw lastError ?? new Error('Gemini could not process the timetable.');
}

function isScheduleRow(value: unknown): value is ParsedScheduleRow {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<ParsedScheduleRow>;
  return typeof row.date === 'string' && typeof row.subject === 'string' &&
    typeof row.topic === 'string' && typeof row.is_test === 'boolean';
}

async function parseSchedule(response: Response): Promise<ParsedScheduleRow[]> {
  const result = await response.json();
  const parts = result?.candidates?.[0]?.content?.parts;
  const text = parts?.find((part: { text?: string; thought?: boolean }) => typeof part.text === 'string' && !part.thought)?.text;
  if (typeof text !== 'string') throw new Error('Gemini returned no schedule JSON.');
  const rows: unknown = JSON.parse(text)?.rows;
  if (!Array.isArray(rows) || !rows.every(isScheduleRow)) {
    throw new Error('Gemini returned an invalid schedule response.');
  }
  return rows;
}

export async function extractSchedule(file: File, {
  signal, client, apiKey, onProgress,
}: {
  signal: AbortSignal;
  client?: SupabaseClient;
  apiKey?: string;
  onProgress?: (message: string) => void;
}): Promise<ParsedScheduleRow[]> {
  if (!file.size) throw new Error('Choose a nonempty file.');
  if (file.size > maxFileBytes) throw new Error('The timetable file exceeds 20 MB.');
  const mimeType = mediaType(file);
  const key = apiKey?.trim();
  if (key) {
    const body = geminiPayload(await file.arrayBuffer(), mimeType);
    return parseSchedule(await requestWithRetry((model) => requestGemini(
      model, key, body, AbortSignal.any([signal, AbortSignal.timeout(85_000)]),
    ), signal, onProgress));
  }

  const response = await requestWithRetry(async (model) => {
    const headers = { 'Content-Type': mimeType, [geminiModelHeader]: model };
    if (import.meta.env.DEV) {
      return fetch('/api/schedule-import', { method: 'POST', headers, body: file, signal });
    }
    if (!client) throw new Error('Add a Gemini API key in PDF Import or Settings.');
    const { data, error, response } = await client.functions.invoke('schedule-ai', { headers, body: file, signal });
    if (error?.context instanceof Response) return error.context;
    if (error) {
      if (error.context instanceof Error) throw error.context;
      throw error;
    }
    // The Functions client consumes JSON responses when it returns the parsed data.
    return Response.json(data, { status: response?.status ?? 200 });
  }, signal, onProgress);
  return parseSchedule(response);
}
