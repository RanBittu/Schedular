import { isIsoCalendarDate } from '@/utils/dateUtils';
import { plainText } from '@/utils/plainText';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ParsedScheduleRow } from '@/types/scheduler';
import { geminiMediaTypes, geminiModelHeader, geminiModels, geminiPayload, geminiTimeoutCode, geminiTimeoutMs, maxFileBytes, matchesScheduleMedia, maxScheduleRows, requestGemini, uploadTimeoutCode } from '../../supabase/functions/_shared/gemini';

const maxAttempts = 2;
const initialDelayMs = 1500;

export class ScheduleImportError extends Error {
  constructor(message: string, public readonly showKeyEditor = false) {
    super(message);
  }
}

function mediaType(file: File) {
  if (geminiMediaTypes.includes(file.type)) return file.type;
  if (/\.pdf$/i.test(file.name)) return 'application/pdf';
  if (/\.png$/i.test(file.name)) return 'image/png';
  if (/\.jpe?g$/i.test(file.name)) return 'image/jpeg';
  if (/\.webp$/i.test(file.name)) return 'image/webp';
  throw new Error('Choose a PDF, PNG, JPEG, or WebP file.');
}

async function responseError(response: Response, personalKey?: string) {
  const data = await response.json().catch(() => undefined);
  const details = data?.error?.details;
  if (personalKey && ([401, 403].includes(response.status) ||
    (Array.isArray(details) && details.some((detail) => detail?.reason === 'API_KEY_INVALID')))) {
    return { error: new ScheduleImportError('Google rejected this Gemini key. Check the key and its API restrictions, then save it again.', true), stop: true };
  }
  const message = [data?.error?.message, data?.error, data?.message]
    .find((value) => typeof value === 'string' && value.length);
  const showKeyEditor = data?.code === 'SCHEDULER_KEY_REQUIRED' || data?.code === 'SCHEDULER_IMPORT_LIMIT' || data?.code === 'SCHEDULER_IMPORT_UNAVAILABLE';
  const timedOut = data?.code === geminiTimeoutCode || response.status === 408 || response.status === 504;
  const sanitized = data?.code === 'SCHEDULER_KEY_REQUIRED'
    ? 'Shared timetable import is unavailable. Open Gemini API key below, paste your key, then upload again.'
    : personalKey ? message?.replaceAll(personalKey, '[redacted]') : message;
  return {
    error: new ScheduleImportError(sanitized ?? `Timetable import returned HTTP ${response.status}.`, showKeyEditor),
    stop: showKeyEditor || data?.code === uploadTimeoutCode,
    timedOut,
  };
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
  send: (model: typeof geminiModels[number], signal: AbortSignal) => Promise<Response>,
  signal: AbortSignal,
  onProgress?: (message: string) => void,
  personalKey?: string,
) {
  let lastError: Error | undefined;
  let timedOut = false;
  for (const [index, model] of geminiModels.entries()) {
    signal.throwIfAborted();
    if (index) onProgress?.('Trying a backup Gemini model…');
    const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(geminiTimeoutMs + 10_000)]);
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = await send(model, requestSignal);
        if (response.ok) return await parseSchedule(response);
        const failure = await responseError(response, personalKey);
        requestSignal.throwIfAborted();
        if (failure.stop) throw failure.error;
        lastError = failure.error;

        if (failure.timedOut) {
          timedOut = true;
          break;
        }
        if ([404, 429, 502].includes(response.status)) break;
        if (response.status !== 503) throw failure.error;
        if (attempt < maxAttempts) {
          onProgress?.('Gemini is busy. Retrying…');
          await waitForRetry(initialDelayMs, requestSignal);
        }
      } catch (error) {
        signal.throwIfAborted();
        if (requestSignal.aborted) {
          timedOut = true;
          break;
        }
        if (error instanceof TypeError) {
          const destination = personalKey ? 'Google Gemini' : 'the Scheduler import service';
          const nextStep = personalKey ? 'Check your connection and browser permissions for Google Gemini.'
            : 'Check your connection or enter a personal Gemini key to connect directly to Google.';
          throw new ScheduleImportError(`Could not reach ${destination}. ${nextStep}`, !personalKey);
        }
        throw error;
      }
    }
  }

  if (timedOut) throw new ScheduleImportError('Gemini timed out while reading this timetable. Retry the file, upload fewer pages, or enter the schedule manually.');
  throw lastError ?? new ScheduleImportError('Gemini could not process the timetable.');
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
  if (rows.length > maxScheduleRows) throw new Error('The timetable has too many rows. Split it into smaller files and try again.');
  return rows.map(({ date, subject, topic, is_test }) => ({
    date: isIsoCalendarDate(date.trim()) ? date.trim() : '',
    subject: plainText(subject).slice(0, 100),
    topic: plainText(topic).slice(0, 200),
    is_test,
  }));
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
  const signature = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  if (!matchesScheduleMedia(signature, mimeType)) throw new Error('The file contents do not match the selected file type.');
  const key = apiKey?.trim();
  if (key) {
    const body = geminiPayload(await file.arrayBuffer(), mimeType);
    return requestWithRetry((model, requestSignal) =>
      requestGemini(model, key, body, requestSignal), signal, onProgress, key);
  }

  return requestWithRetry(async (model, requestSignal) => {
    const headers = { 'Content-Type': mimeType, [geminiModelHeader]: model };
    if (import.meta.env.DEV) {
      return fetch('/api/schedule-import', { method: 'POST', headers, body: file, signal: requestSignal });
    }
    if (!client) throw new ScheduleImportError('Open Gemini API key below, paste your key, then upload again.', true);
    const { data, error, response } = await client.functions.invoke('schedule-ai', { headers, body: file, signal: requestSignal });
    if (error?.context instanceof Response) return error.context;
    if (error) {
      if (error.context instanceof Error) throw error.context;
      throw error;
    }
    // The Functions client consumes JSON responses when it returns the parsed data.
    return Response.json(data, { status: response?.status ?? 200 });
  }, signal, onProgress);
}
