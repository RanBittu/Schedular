import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { scheduleJson } from '../_shared/gemini.ts';
import { forwardAi } from '../_shared/openrouter.ts';

const cors = {
  ...corsHeaders,
  'Access-Control-Allow-Headers': corsHeaders['Access-Control-Allow-Headers'] + ', prefer, x-region, x-scheduler-purpose, x-scheduler-gemini-model',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const env = (key: string) => Deno.env.get(key);
const options = { auth: { persistSession: false, autoRefreshToken: false } };

async function handle(request: Request) {
  const jwt = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!jwt) return scheduleJson({ error: 'Sign in to use AI.' }, 401);
  const url = env('SUPABASE_URL')!;
  const client = createClient(url, env('SUPABASE_ANON_KEY')!, options);
  const { data: { user }, error } = await client.auth.getUser(jwt);
  if (error || !user) return scheduleJson({ error: 'Sign in to use AI.' }, 401);
  if (user.is_anonymous) return scheduleJson({ error: 'Use a registered account.' }, 403);
  return forwardAi(request, env, async () => {
    const server = createClient(url, env('SUPABASE_SERVICE_ROLE_KEY')!, options);
    const { data, error } = await server.rpc('scheduler_reserve_import', { p_user_id: user.id });
    if (error) return scheduleJson({ error: 'AI unavailable.' }, 503);
    if (data !== true) return scheduleJson({ error: 'AI limit reached.' }, 429);
  });
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  const response = await handle(request).catch(() => scheduleJson({ error: 'AI unavailable.' }, 503));
  for (const [name, value] of Object.entries(cors)) response.headers.set(name, value);
  return response;
});
