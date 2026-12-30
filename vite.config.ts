import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { Readable } from 'node:stream';
import { fetchGitHubCommits, type GitHubCommit } from './src/services/githubCommits';
import { forwardAi } from './supabase/functions/_shared/openrouter';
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

function gitCommitSnapshot(owner: string, repo: string): GitHubCommit[] {
  try {
    const remote = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const slug = remote.match(/github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?$/i)?.[1];
    if (slug?.toLowerCase() !== (owner + '/' + repo).toLowerCase()) return [];
    const ref = execFileSync('git', ['for-each-ref', '--format=%(refname)', 'refs/remotes/origin/HEAD'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || 'HEAD';
    const log = execFileSync('git', ['log', '-30', '-z', '--format=%H%x1f%cI%x1f%B', ref],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return log.split('\0').filter(Boolean).map((entry) => {
      const [sha, date, ...message] = entry.split('\x1f');
      return { sha, date, message: message.join('\x1f').trim() };
    });
  } catch {
    return [];
  }
}

export default defineConfig(async ({ mode, command, isPreview }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const owner = env.VITE_GITHUB_OWNER?.trim() || 'RanBittu';
  const repo = env.VITE_GITHUB_REPO?.trim() || 'Schedular';
  if (!/^[a-zA-Z0-9-]+$/.test(owner) || !/^[a-zA-Z0-9_.-]+$/.test(repo) || repo === '.' || repo === '..') {
    throw new Error('Set a valid GitHub owner and repository name for the changelog.');
  }
  const changelogToken = loadEnv(mode, process.cwd(), 'GITHUB_CHANGELOG_TOKEN').GITHUB_CHANGELOG_TOKEN ?? env.VITE_GITHUB_TOKEN;
  const snapshot = command === 'build'
    ? await fetchGitHubCommits(owner, repo, AbortSignal.timeout(4000), changelogToken?.trim())
      .catch(() => gitCommitSnapshot(owner, repo))
    : gitCommitSnapshot(owner, repo);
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
      __SCHEDULER_DEV_SERVER__: JSON.stringify(command === 'serve' && !isPreview),
      __SCHEDULER_LOCAL_AI__: JSON.stringify(command === 'serve' && !isPreview &&
        loadEnv(mode, process.cwd(), 'SCHEDULER_ENABLE_AI').SCHEDULER_ENABLE_AI === 'true'),
      __SCHEDULER_VERSION__: JSON.stringify(JSON.parse(readFileSync('package.json', 'utf8')).version),
      __SCHEDULER_COMMIT_SNAPSHOT__: JSON.stringify(snapshot),
      'import.meta.env.VITE_GITHUB_OWNER': JSON.stringify(owner),
      'import.meta.env.VITE_GITHUB_REPO': JSON.stringify(repo),
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(url ?? ''),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(key ?? ''),
    },
    plugins: [
      react(),
      {
        name: 'scheduler-offline-shell',
        apply: 'build',
        enforce: 'post',
        writeBundle(output, bundle) {
          const worker = readFileSync('public/sw.js', 'utf8');
          const shellFiles = [...new Set(['/index.html', '/manifest.webmanifest', '/theme-init.js',
            '/brand/google-g.svg',
            '/brand/scheduler-logo.png', '/brand/scheduler-logo-dark.png',
            '/brand/scheduler-icon-192.png', '/brand/scheduler-icon-512.png',
            ...Object.keys(bundle).filter((name) => name.startsWith('assets/')).map((name) => '/' + name),
          ])];
          const directory = output.dir ?? 'dist';
          const hash = createHash('sha256').update(worker);
          for (const file of shellFiles) hash.update(readFileSync(path.join(directory, file)));
          const cacheName = 'scheduler-shell-' + hash.digest('hex').slice(0, 16);
          writeFileSync(path.join(directory, 'sw.js'),
            `self.schedulerShell = ${JSON.stringify({ cacheName, shellFiles })};\n${worker}`);
        },
      },
      {
        name: 'scheduler-netlify-headers',
        apply: 'build',
        writeBundle(output) {
          const destinations = ["'self'", 'https://api.github.com'];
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
          const secrets = loadEnv(mode, process.cwd(), ['SCHEDULER_ENABLE_', 'OPENROUTER_']);
          const geminiKey = loadEnv(mode, process.cwd(), 'GEMINI_API_KEY').GEMINI_API_KEY?.trim();
          for (const route of ['/api/scheduler-ai', '/api/schedule-import']) {
            const ai = route === '/api/scheduler-ai';
            if (!ai && secrets.SCHEDULER_ENABLE_SCHEDULE_IMPORT !== 'true') continue;
            server.middlewares.use(route, async (incoming, outgoing) => {
              const clientAddress = incoming.socket.remoteAddress ?? '';
              const origin = incoming.headers.origin;
              const host = incoming.headers.host ?? '';
              const loopbackHost = /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host);
              if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(clientAddress) ||
                  !loopbackHost || incoming.headers['sec-fetch-site'] === 'cross-site' ||
                  (origin && origin !== `http://${host}` && origin !== `https://${host}`)) {
                outgoing.writeHead(403, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
                outgoing.end(JSON.stringify({ error: 'Use localhost for AI requests in development.' }));
                return;
              }

              const controller = new AbortController();
              outgoing.once('close', () => controller.abort());
              try {
                const method = incoming.method ?? 'GET';
                const headers = new Headers({ 'Content-Type': incoming.headers['content-type'] ?? '' });
                const model = incoming.headers[geminiModelHeader];
                if (!ai && typeof model === 'string') headers.set(geminiModelHeader, model);
                if (incoming.headers['content-length']) headers.set('Content-Length', incoming.headers['content-length']);
                const request = new Request('http://localhost' + route + new URL(incoming.url ?? '/', 'http://localhost').search, {
                  method,
                  headers,
                  ...(method === 'POST' ? { body: Readable.toWeb(incoming), duplex: 'half' } : {}),
                  signal: controller.signal,
                });
                const response = ai ? await forwardAi(request, name => secrets[name]) : await forwardSchedule(request, geminiKey);
                outgoing.writeHead(response.status, Object.fromEntries(response.headers));
                outgoing.end(await response.text());
              } catch {
                if (controller.signal.aborted) return;
                outgoing.writeHead(500, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
                outgoing.end(JSON.stringify({ error: 'Could not process this request.' }));
              }
            });
          }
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
