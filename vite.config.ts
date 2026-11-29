import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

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
  const allowed = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'];
  if (Object.keys(env).some((name) => !allowed.includes(name))) {
    throw new Error('Only VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY may be exposed to the browser.');
  }
  const url = env.VITE_SUPABASE_URL?.trim();
  const key = env.VITE_SUPABASE_ANON_KEY?.trim();
  if (process.env.NETLIFY === 'true' && process.env.CONTEXT === 'production' && (!url || !key)) {
    throw new Error('Production requires VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable sign-in.');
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
    plugins: [react()],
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
    optimizeDeps: {
      include: ['pdfjs-dist'],
    },
  };
});
