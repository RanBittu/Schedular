import { forwardAi } from './openrouter.ts';
import { outputs } from './aiContract.ts';

function check(value: unknown, message = 'Unexpected result'): asserts value {
  if (!value) throw new Error(message);
}
const config: Record<string, string> = {
  SCHEDULER_ENABLE_AI: 'true', OPENROUTER_API_KEY: 'test-only', OPENROUTER_TEXT_MODEL: 'test/text:free',
  OPENROUTER_VISION_MODEL: 'test/vision:free',
};
const env = (name: string) => config[name];
const input = { today: '2026-12-30', mode: 'study', destinations: ['sessions'], categories: ['Maths'], text: 'Maths tomorrow a@example.com' };
function request(purpose = 'quick-add', body = JSON.stringify(input), mime = 'application/json') {
  return new Request('http://localhost/?purpose=' + purpose, {
    method: 'POST', body, headers: { 'Content-Type': mime, 'x-scheduler-gemini-model': 'untrusted' },
  });
}
const complete = (value: unknown) => Response.json({
  choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(value) } }],
});
async function mock(reply: (options: RequestInit) => Response, test: () => Promise<void>) {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = (_url, options) => Promise.resolve(reply(options!));
    await test();
  } finally { globalThis.fetch = original; }
}

Deno.test('reject disabled, missing key, unsupported input and exhausted quota before sending', async () => {
  for (const missing of ['OPENROUTER_API_KEY', 'SCHEDULER_ENABLE_AI']) {
    check((await forwardAi(request(), key => key === missing ? undefined : env(key))).status === 503);
  }
  check((await forwardAi(request('dump', JSON.stringify({ ...input, text: 'x'.repeat(12001) })), env)).status === 400);
  check((await forwardAi(request('dump', JSON.stringify({ ...input, model: 'untrusted' })), env)).status === 400);
  check((await forwardAi(request('syllabus', 'fake', 'image/png'), env)).status === 415);
  const large = request('timetable', '%PDF-', 'application/pdf');
  large.headers.set('Content-Length', String(20 * 1024 * 1024 + 1));
  check((await forwardAi(large, env)).status === 413);
  check((await forwardAi(request(), env, async () => new Response(null, { status: 429 }))).status === 429);
});

Deno.test('use server models, redact addresses, reserve both strict and plain JSON attempts', async () => {
  let reserved = 0;
  await mock(options => {
    const body = JSON.parse(String(options.body));
    check(body.model === 'test/text:free' && !String(options.body).includes('a@example.com'));
    check(new Headers(options.headers).get('X-Title') === 'Scheduler.ai');
    if (reserved === 1) {
      check(body.response_format.json_schema.strict);
      return new Response(null, { status: 400 });
    }
    check(!body.response_format);
    return complete({ sessions: [], tests: [], todos: [] });
  }, async () => {
    const response = await forwardAi(request(), env, async () => { reserved++; return undefined; });
    check(response.ok && reserved === 2);
  });
});

Deno.test('PDF input uses the vision model and accepts overlapping periods', async () => {
  await mock(options => {
    const body = JSON.parse(String(options.body));
    check(body.plugins[0].pdf.engine === 'cloudflare-ai');
    check(body.model === 'test/vision:free' && body.messages[1].content[1].file.file_data.startsWith('data:application/pdf;base64,'));
    return complete({ days: ['Friday'], rows: ['09:00', '09:30'].map(start => ({
      start, end: '10:00', slots: [{ day: 'Friday', label: 'Maths', topic: '' }],
    })) });
  }, async () => {
    const response = await forwardAi(request('timetable', '%PDF-1.7', 'application/pdf'), env);
    check(response.ok && outputs.timetable.parse(await response.json()).rows.length === 2);
  });
});

Deno.test('reject malformed dates and never forward provider errors', async () => {
  await mock(() => complete({ sessions: [{ date: '2027-02-29', subject: 'Maths', topic: 'Review' }], tests: [], todos: [] }),
    async () => check((await forwardAi(request(), env)).status === 502));
  for (const status of [402, 408, 429, 504]) {
    await mock(() => new Response('provider detail', { status }), async () => {
      const response = await forwardAi(request(), env);
      check(response.status === (status === 408 ? 504 : status) && !(await response.text()).includes('provider detail'));
    });
  }
});

Deno.test('paid settings cannot trigger paid routing', async () => {
  await mock(options => {
    const body = JSON.parse(String(options.body));
    check(body.model === 'openrouter/free' && !body.models);
    return complete({ sessions: [], tests: [], todos: [] });
  }, async () => {
    const result = await forwardAi(request(), key => key.includes('MODEL') ? 'example/paid' : env(key));
    check(result.ok);
  });
});

const brief = {
  today: '2026-12-30', mode: 'personal', destinations: ['todos'], tone: 'evening',
  sessionsToday: 0, sessionsDone: 0, overdueSessions: 0, tasksToday: 1, tasksDone: 1,
  overdueTasks: 0, highPriorityOpen: 0, upcomingTasks: [], upcomingTests: [],
};
Deno.test('brief retries malformed structured output and accepts a concise summary', async () => {
  let attempts = 0;
  await mock(options => {
    const body = JSON.parse(String(options.body));
    if (attempts === 1) return complete({ summary: 'Missing focus' });
    check(!body.response_format && body.messages[0].content.includes('"required"'));
    return complete({ summary: 'All done.', focus: 'Plan tomorrow.' });
  }, async () => {
    const result = await forwardAi(request('brief', JSON.stringify(brief)), env, async () => { attempts++; });
    check(result.ok && attempts === 2 && (await result.json()).summary === 'All done.');
  });
});

Deno.test('brief stops after two invalid responses and checks quota before retrying', async () => {
  for (const limited of [true, false]) {
    let attempts = 0;
    let calls = 0;
    await mock(() => {
      calls++;
      return Response.json({ choices: [] });
    }, async () => {
      const result = await forwardAi(request('brief', JSON.stringify({ ...brief, tone: 'morning' })), env,
        async () => ++attempts === 2 && limited ? new Response(null, { status: 429 }) : undefined);
      check(attempts === 2 && calls === (limited ? 1 : 2) && result.status === (limited ? 429 : 502));
    });
  }
});
