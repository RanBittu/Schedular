import { createClient } from 'npm:@supabase/supabase-js@2';
import { forwardSchedule, geminiModelHeader, scheduleJson } from '../_shared/gemini.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': `authorization, x-client-info, apikey, content-type, ${geminiModelHeader}`,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } };

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors });

  const response = await (async () => {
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
      if (error) return scheduleJson({ error: 'Shared timetable import is temporarily unavailable.' }, 503);
      if (allowed !== true) return scheduleJson({
        code: 'SCHEDULER_IMPORT_LIMIT',
        error: 'Shared timetable import limit reached. Try again later or use your own Gemini key.',
      }, 429);
    });
  })();

  for (const [name, value] of Object.entries(cors)) response.headers.set(name, value);
  return response;
});
