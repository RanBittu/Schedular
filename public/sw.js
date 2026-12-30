const { cacheName, shellFiles } = self.schedulerShell;
const prefix = 'scheduler-shell-';
const shell = new Set(shellFiles.map((path) => new URL(path, self.location.origin).href));

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then(async (cache) => {
    try {
      await cache.addAll(shellFiles.map((path) => new Request(path, { cache: 'reload', credentials: 'omit' })));
    } catch (error) {
      await caches.delete(cacheName);
      throw error;
    }
  }));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith(prefix) && name !== cacheName).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate' && (url.pathname === '/app' || url.pathname === '/app/' || url.pathname === '/')
      && ![...url.searchParams.keys()].some((key) => key !== 'local')) {
    event.respondWith(fetch(request).catch(async () => (await (await caches.open(cacheName)).match('/index.html')) ?? Response.error()));
  } else if (shell.has(url.href)) {
    event.respondWith((async () => (await (await caches.open(cacheName)).match(request.url)) ?? fetch(request))());
  }
});

self.addEventListener('notificationclick', (event) => {
  if (event.notification.tag !== 'scheduler-focus-lock-nudge') return;
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      const url = new URL(client.url);
      if (url.origin !== self.location.origin || !['/app', '/app/'].includes(url.pathname)) continue;
      try { await client.focus(); return; } catch { /* The window may have just closed. */ }
    }
    await self.clients.openWindow('/app');
  })());
});
