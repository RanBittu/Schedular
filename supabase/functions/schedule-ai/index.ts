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

async function handleImport(request: Request) {
  if (request.method !== 'POST') return scheduleJson({ error: 'Method not allowed.' }, 405);
  const jwt = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!jwt) return scheduleJson({ error: 'Sign in to import a timetable.' }, 401);

  const url = Deno.env.get('SUPABASE_URL')!;
  const client = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, clientOptions);
  const { data: { user }, error } = await client.auth.getUser(jwt);
  if (error || !user) return scheduleJson({ error: 'Sign in to import a timetable.' }, 401);

  if (user.is_anonymous) return scheduleJson({ error: 'Use a registered account to import a timetable.' }, 403);
  return forwardSchedule(request, Deno.env.get('GEMINI_API_KEY'), async () => {
    const server = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, clientOptions);
    const { data: allowed, error } = await server.rpc('scheduler_reserve_import', { p_user_id: user.id });
    if (error) return scheduleJson({
      code: 'SCHEDULER_IMPORT_UNAVAILABLE',
      error: 'Shared timetable import is temporarily unavailable. Try again later or use your own Gemini key.',
    }, 503);
    if (allowed !== true) return scheduleJson({
      code: 'SCHEDULER_IMPORT_LIMIT',
      error: 'Shared timetable import limit reached. Try again later or use your own Gemini key.',
    }, 429);
  });
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

  const response = await handleImport(request).catch(() =>
    scheduleJson({ error: 'Timetable import is temporarily unavailable. Try again later.' }, 500));

  for (const [name, value] of Object.entries(cors)) response.headers.set(name, value);
  return response;
});
