import { createClient } from 'npm:@supabase/supabase-js@2';
import { customEndpoint, isProvider, requestSchedule, ScheduleTimeoutError } from '../_shared/providers.ts';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers });
}

class RequestError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

// A 4 MB file expands to roughly 5.33 MB in Base64, leaving room for metadata.
const maxRequestBytes = 5_500_000;

async function readRequestBody(request: Request) {
  if (Number(request.headers.get('Content-Length')) > maxRequestBytes) {
    throw new RequestError('The timetable request is too large.', 413);
  }
  if (!request.body) throw new RequestError('Send a JSON request.');

  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const text: string[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxRequestBytes) {
        void reader.cancel().catch(() => { /* The client may already have disconnected. */ });
        throw new RequestError('The timetable request is too large.', 413);
      }
      text.push(decoder.decode(value, { stream: true }));
    }
  } finally {
    reader.releaseLock();
  }
  text.push(decoder.decode());
  const body = JSON.parse(text.join(''));
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new RequestError('Send a JSON object.');
  return body;
}

const fromBase64 = (value: string) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

async function encryptionKey() {
  const bytes = fromBase64(Deno.env.get('SCHEDULER_AI_ENCRYPTION_KEY') ?? '');
  if (bytes.length !== 32) throw new RequestError('AI credential encryption is not configured.', 503);
  return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

function checkEndpoint(endpoint: string) {
  const normalized = customEndpoint(endpoint);
  const allowed = (Deno.env.get('SCHEDULER_CUSTOM_AI_ENDPOINTS') ?? '').split(',')
    .map((entry) => entry.trim()).filter(Boolean).map(customEndpoint);
  if (!allowed.includes(normalized)) throw new RequestError('This custom endpoint is not enabled on this deployment.');
  return normalized;
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers });
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
  const jwt = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!jwt) return json({ error: 'Sign in to use cloud AI.' }, 401);

  try {
    const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: { user }, error: authError } = await client.auth.getUser(jwt);
    if (authError || !user) return json({ error: 'Sign in to use cloud AI.' }, 401);

    const body = await readRequestBody(request);
    const table = client.from('scheduler_ai_credentials');
    if (body.action === 'status') {
      const { data, error } = await table.select('provider').eq('user_id', user.id).neq('provider', 'gemini');
      if (error) throw error;
      return json({ providers: data.map((row) => row.provider) });
    }

    const provider = body.action === 'key' ? body.provider : body.preference?.provider;
    if (!isProvider(provider)) throw new RequestError('Choose a supported AI provider.');
    if (provider === 'gemini') throw new RequestError('Use Gemini directly from the browser.');
    const context = new TextEncoder().encode(`${user.id}:${provider}`);

    if (body.action === 'key') {
      if (body.key === null) {
        const { error } = await table.delete().eq('user_id', user.id).eq('provider', provider);
        if (error) throw error;
        return json({ configured: false });
      }
      if (typeof body.key !== 'string' || !body.key.trim() || body.key.length > 3000) {
        throw new RequestError('Enter a valid API key.');
      }
      const endpoint = provider === 'custom' ? checkEndpoint(body.endpoint) : null;
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ciphertext = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv, additionalData: context }, await encryptionKey(), new TextEncoder().encode(body.key.trim()),
      );
      const { error } = await table.upsert({
        user_id: user.id, provider, endpoint, iv: toBase64(iv), ciphertext: toBase64(new Uint8Array(ciphertext)),
      });
      if (error) throw error;
      return json({ configured: true });
    }

    if (body.action !== 'extract') throw new RequestError('Unknown action.');
    const { model } = body.preference;
    if (typeof model !== 'string' || !/^[\w./:@+-]{1,160}$/.test(model)) {
      throw new RequestError('Enter a valid model ID.');
    }
    const input = body.input;
    if (!input || !(typeof input.text === 'string' && input.text.length <= 120_000 ||
      typeof input.data === 'string' && input.data.length <= 5_334_000 &&
      ['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(input.mimeType))) {
      throw new RequestError('The timetable is too large or has an unsupported format.');
    }
    const { data: credential, error } = await table.select('endpoint, iv, ciphertext')
      .eq('user_id', user.id).eq('provider', provider).maybeSingle();
    if (error) throw error;
    if (!credential) return json({ error: 'Add an API key for this provider in Settings to use AI extraction.' }, 409);
    const endpoint = provider === 'custom' ? checkEndpoint(body.preference.endpoint) : undefined;
    if (endpoint && endpoint !== credential.endpoint) {
      throw new RequestError('Save the API key again for this custom endpoint.');
    }
    const rawKey = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(credential.iv), additionalData: context }, await encryptionKey(), fromBase64(credential.ciphertext),
    );
    const timeout = AbortSignal.timeout(55_000);
    try {
      const rows = await requestSchedule({ provider, model, endpoint }, new TextDecoder().decode(rawKey), input, false, timeout);
      return json({ rows });
    } catch (error) {
      if (error instanceof ScheduleTimeoutError || timeout.aborted) {
        return json({ error: new ScheduleTimeoutError().message, code: 'SCHEDULE_AI_TIMEOUT' }, 504);
      }
      const message = error instanceof Error ? error.message : 'AI extraction failed.';
      return json({ error: message }, 502);
    }
  } catch (error) {
    if (error instanceof RequestError) return json({ error: error.message }, error.status);
    if (error instanceof TypeError || error instanceof SyntaxError) return json({ error: 'Invalid schedule request or endpoint.' }, 400);
    return json({ error: 'The cloud AI service could not complete this request.' }, 500);
  }
});
