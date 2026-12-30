import { FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js';
import { outputs, redact, type Purpose, type Result, type briefInput, type draftInput } from '../../supabase/functions/_shared/aiContract';
import { plainText } from '@/utils/plainText';
import type { TodoPriority } from '@/types/scheduler';

export const localAi = __SCHEDULER_DEV_SERVER__ && __SCHEDULER_LOCAL_AI__
  && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
type Inputs = {
  brief: ReturnType<typeof briefInput.parse>;
  'quick-add': ReturnType<typeof draftInput.parse>;
  dump: ReturnType<typeof draftInput.parse>;
  syllabus: File;
  timetable: File;
};
export type AiDraft = {
  kind: 'sessions' | 'todos' | 'tests';
  title: string;
  subject: string;
  date: string;
  priority: TodoPriority;
  selected: boolean;
};

const media: Record<string, string> = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
function fileType(file: File) {
  const mime = media[file.name.split('.').pop()?.toLowerCase() ?? ''];
  if (typeof mime !== 'string' || (file.type && file.type !== 'application/octet-stream' && file.type !== mime))
    throw new Error('Choose a PDF, PNG, JPEG or WebP file.');
  if (!file.size || file.size > 20 * 1024 * 1024) throw new Error('Choose a nonempty file up to 20 MB.');
  return mime;
}
// Back off across panels after the server rejects a request. Never persist account state.
const cooldowns = new Map<SupabaseClient | undefined, { until: number; message: string }>();
export function aiUnavailable(client?: SupabaseClient) {
  if (!navigator.onLine) return 'Connect to the internet to use AI.';
  const cooldown = cooldowns.get(client);
  return cooldown && cooldown.until > Date.now() ? cooldown.message : '';
}

function failure(status: number) {
  if (status === 401 || status === 403) return 'Sign in with a registered account to use AI.';
  if (status === 402) return 'The provider declined this request for billing reasons. Check the free model configuration.';
  if (status === 404) return localAi ? 'Cloud AI is unavailable. Use Demo Sign-In to test locally.' : 'AI is unavailable for this workspace.';
  if (status === 429) return 'AI limit reached. Try again later.';
  if (status === 408 || status === 504) return 'AI timed out. Try again later.';
  if (status === 413 || status === 415) return 'Choose a valid PDF, PNG, JPEG or WebP up to 20 MB.';
  if (status === 502 || status === 400) return 'Could not read this input. Try a shorter or clearer version.';
  return 'Scheduler.ai is unavailable. You can still plan manually.';
}

export async function schedulerAi<P extends Purpose>(client: SupabaseClient | undefined, purpose: P,
  input: Inputs[P], signal?: AbortSignal): Promise<Result<P>> {
  const unavailable = aiUnavailable(client);
  if (unavailable) throw new Error(unavailable);
  if (!client && !localAi) throw new Error(failure(401));
  const headers = { 'Content-Type': input instanceof File ? fileType(input) : 'application/json' };
  const body = !(input instanceof File) && 'text' in input
    ? { ...input, text: redact(input.text), categories: input.categories.map(redact).filter(name => !name.includes('[redacted]')) }
    : input;
  const path = 'scheduler-ai?purpose=' + purpose;
  let data: unknown;
  let status = 0;
  try {
    if (client) {
      const result = await client.functions.invoke(path, { body, headers, signal });
      if (result.error instanceof FunctionsHttpError) status = result.error.context.status;
      else if (result.error) status = 503;
      data = result.data;
    } else {
      const response = await fetch('/api/' + path, { method: 'POST', headers, signal,
        body: body instanceof File ? body : JSON.stringify(body) });
      if (!response.ok) status = response.status;
      else data = await response.json();
    }
  } catch { status = 503; }
  if (signal?.aborted) throw new Error('Request cancelled.');
  if (status === 402 || status === 429 || status === 503 || status === 404) {
    cooldowns.set(client, { until: Date.now() + 60000, message: failure(status) });
    window.dispatchEvent(new Event('scheduler-ai-status'));
  }
  const briefFailure = 'Couldn’t generate the AI brief.';
  if (status) throw new Error(purpose === 'brief' && [400, 502].includes(status) ? briefFailure : failure(status));
  try { return outputs[purpose].parse(data) as Result<P>; }
  catch (cause) {
    if (purpose === 'brief') throw new Error(briefFailure);
    throw cause;
  }
}

export function reviewRows(data: Result<'quick-add'>, categories: string[]): AiDraft[] {
  const rows: AiDraft[] = [
    ...data.sessions.map(item => ({ ...item, kind: 'sessions' as const, title: item.topic, priority: 'Medium' as const, selected: true })),
    ...data.todos.map(item => ({ ...item, kind: 'todos' as const, date: item.dueDate, selected: true })),
    ...data.tests.map(item => ({ ...item, kind: 'tests' as const, selected: true })),
  ];
  return rows.map(row => ({ ...row, title: plainText(row.title),
    subject: categories.find(name => name.toLowerCase() === row.subject.toLowerCase()) ?? plainText(row.subject) }));
}

export function localFocus(input: Inputs['brief']) {
  const overdue = input.overdueTasks + input.overdueSessions;
  return input.highPriorityOpen ? 'Spend 20 minutes on your highest-priority task.'
    : overdue ? 'Spend 20 minutes catching up on the oldest overdue item.'
    : input.sessionsDone < input.sessionsToday || input.tasksDone < input.tasksToday
      ? 'Spend 20 minutes finishing one open item.'
      : input.tone === 'evening' ? 'Take 10 minutes to plan tomorrow.' : 'Take 10 minutes to plan your next priority.';
}
