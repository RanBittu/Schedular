import { readFileSync, writeFileSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { Readable } from 'node:stream';
import { forwardSchedule, geminiModelHeader } from './supabase/functions/_shared/gemini';

function isPublicSupabaseKey(key: string) {
  if (key.startsWith('sb_publishable_')) return true;
  const parts = key.split('.');
  if (parts.length !== 3) return false;
  try {
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')).role === 'anon';
  } catch {
    return false;
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  let url = env.VITE_SUPABASE_URL?.trim();
  let key = env.VITE_SUPABASE_ANON_KEY?.trim();
  if (process.env.NETLIFY === 'true' && process.env.CONTEXT === 'production' && (!url || !key)) {
    const defaultUrl = process.env.SCHEDULER_DEFAULT_SUPABASE_URL?.trim();
    const defaultKey = process.env.SCHEDULER_DEFAULT_SUPABASE_ANON_KEY?.trim();
    if (!defaultUrl || !defaultKey || (url && url !== defaultUrl) || (key && key !== defaultKey)) {
      throw new Error('Production requires VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY from the same project.');
    }
    url = defaultUrl;
    key = defaultKey;
  }
  if (url || key) {
    if (!url || !key || !isPublicSupabaseKey(key)) {
      throw new Error('Set the Supabase URL and a browser-safe anon or publishable key together.');
    }
    let parsed: URL;
    try { parsed = new URL(url); }
    catch { throw new Error('Enter a valid Supabase project URL.'); }
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
    if (parsed.protocol !== 'https:' && !(loopback && parsed.protocol === 'http:')) {
      throw new Error('Use HTTPS for hosted Supabase and HTTP only for local loopback development.');
    }
    if (parsed.username || parsed.password || parsed.search || parsed.hash) {
      throw new Error('Enter a Supabase project URL without credentials, a query, or a fragment.');
    }
  }
  return {
    // Vite's default and custom prefixes match any name that starts with them.
    envPrefix: [],
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(url ?? ''),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(key ?? ''),
    },
    plugins: [
      react(),
      {
        name: 'scheduler-netlify-headers',
        apply: 'build',
        writeBundle(output) {
          const destinations = ["'self'", 'https://generativelanguage.googleapis.com'];
          if (url) {
            const origin = new URL(url).origin;
            destinations.push(origin, origin.replace(/^http/, 'ws'));
          }
          const headers = readFileSync('public/_headers', 'utf8').replace(
            "Content-Security-Policy: ",
            `Content-Security-Policy: connect-src ${destinations.join(' ')}; `,
          );
          writeFileSync(path.join(output.dir ?? 'dist', '_headers'), headers);
        },
      },
      {
        name: 'schedule-import',
        configureServer(server) {
          const geminiEnv = loadEnv(mode, process.cwd(), 'GEMINI_API_KEY');
          const geminiKey = geminiEnv.GEMINI_API_KEY?.trim();
          server.middlewares.use('/api/schedule-import', async (incoming, outgoing) => {
            const clientAddress = incoming.socket.remoteAddress ?? '';
            const origin = incoming.headers.origin;
            const host = incoming.headers.host;
            if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(clientAddress) ||
                (origin && origin !== `http://${host}` && origin !== `https://${host}`)) {
              outgoing.writeHead(403, { 'Content-Type': 'application/json' });
              outgoing.end(JSON.stringify({ error: 'Use localhost to import timetables in development.' }));
              return;
            }

            const controller = new AbortController();
            outgoing.once('close', () => controller.abort());
            try {
              const method = incoming.method ?? 'GET';
              const headers = new Headers({ 'Content-Type': incoming.headers['content-type'] ?? '' });
              const model = incoming.headers[geminiModelHeader];
              if (typeof model === 'string') headers.set(geminiModelHeader, model);
              if (incoming.headers['content-length']) headers.set('Content-Length', incoming.headers['content-length']);
              const response = await forwardSchedule(new Request('http://localhost/api/schedule-import', {
                method,
                headers,
                ...(method === 'POST' ? { body: Readable.toWeb(incoming), duplex: 'half' } : {}),
                signal: controller.signal,
              }), geminiKey);
              outgoing.writeHead(response.status, Object.fromEntries(response.headers));
              outgoing.end(await response.text());
            } catch {
              if (controller.signal.aborted) return;
              outgoing.writeHead(500, { 'Content-Type': 'application/json' });
              outgoing.end(JSON.stringify({ error: 'Could not process the timetable.' }));
            }
          });
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    build: {
      rollupOptions: {
        output: { manualChunks: { supabase: ['@supabase/supabase-js'] } },
      },
    },
  };
});
