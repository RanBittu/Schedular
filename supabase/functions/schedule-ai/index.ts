import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { forwardSchedule, geminiModelHeader, scheduleJson } from '../_shared/gemini.ts';

const cors = {
  ...corsHeaders,
  // Firefox can request Prefer: safe when macOS web-content restrictions are enabled.
  'Access-Control-Allow-Headers': `${corsHeaders['Access-Control-Allow-Headers']}, prefer, x-region, ${geminiModelHeader}`,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } };

async function handleImport(request: Request, syllabus: boolean) {
  if (request.method !== 'POST') return scheduleJson({ error: 'Method not allowed.' }, 405);
  const material = syllabus ? 'syllabus' : 'timetable';
  const jwt = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!jwt) return scheduleJson({ error: `Sign in to import a ${material}.` }, 401);

  const url = Deno.env.get('SUPABASE_URL')!;
  const client = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, clientOptions);
  const { data: { user }, error } = await client.auth.getUser(jwt);
  if (error || !user) return scheduleJson({ error: `Sign in to import a ${material}.` }, 401);

  if (user.is_anonymous) return scheduleJson({ error: `Use a registered account to import a ${material}.` }, 403);
  return forwardSchedule(request, Deno.env.get('GEMINI_API_KEY'), async () => {
    const server = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, clientOptions);
    const { data: allowed, error } = await server.rpc('scheduler_reserve_import', { p_user_id: user.id });
    if (error) return scheduleJson({
      code: 'SCHEDULER_IMPORT_UNAVAILABLE',
      error: `Shared ${material} import is temporarily unavailable. Try again later.`,
    }, 503);
    if (allowed !== true) return scheduleJson({
      code: 'SCHEDULER_IMPORT_LIMIT',
      error: `Shared ${material} import limit reached. Try again later.`,
    }, 429);
  }, syllabus);
}

Deno.serve(async (request) => {
  const syllabus = new URL(request.url).searchParams.get('purpose') === 'syllabus';
  const flag = syllabus ? 'SCHEDULER_ENABLE_SYLLABUS_IMPORT' : 'SCHEDULER_ENABLE_SCHEDULE_IMPORT';
  const enabled = Deno.env.get(flag) === 'true';
  if (!enabled && !syllabus) return scheduleJson({ error: 'Not found.' }, 404);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

  const response = enabled
    ? await handleImport(request, syllabus).catch(() => scheduleJson({ error: 'File import is temporarily unavailable. Try again later.' }, 500))
    : scheduleJson({ error: 'Gemini syllabus import is unavailable in this workspace.' }, 404);

  for (const [name, value] of Object.entries(cors)) response.headers.set(name, value);
  return response;
});
