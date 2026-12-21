/// <reference lib="webworker" />
// This module is compiled as a standalone worker at production build time.
export {};
const worker = self as unknown as ServiceWorkerGlobalScope;
const prefix = 'apni-dukaan-shell-';
const version = prefix + '__REGISTER_BUILD__';
const routes = new Set([
  '/', '/login', '/portal', ...[
    'dashboard', 'inventory', 'sell', 'add-product', 'customers', 'accounting',
    'analytics', 'print-barcode', 'backup', 'receipts', 'profile', 'parties',
  ].map(name => '/portal/' + name),
]);

// Only public static page shells and their hashed assets. No API, auth
// responses, user data, supplier attachments or database keys are cached.
async function installShell() {
  const cache = await caches.open(version);
  const assets = new Set<string>();
  await Promise.all([...routes].map(async path => {
    const response = await fetch(path, { credentials: 'omit', cache: 'reload' });
    if (!response.ok || response.redirected || !response.headers.get('content-type')?.includes('text/html'))
      throw new Error('Register page unavailable');
    const html = await response.clone().text();
    for (const match of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.(?:css|js|woff2)(?:\?[^"]*)?)"/g))
      assets.add(match[1].replaceAll('&amp;', '&'));
    await cache.put(path, response);
  }));
  if (!assets.size) throw new Error('No register assets');
  await cache.addAll([...assets]);
}

worker.addEventListener('install', event => event.waitUntil(installShell()));
// A new build takes over only once the old tabs are closed. Never purge
// IndexedDB, localStorage, or a cache owned by another app.
worker.addEventListener('activate', event => event.waitUntil((async () => {
  await worker.clients.claim();
  for (const name of await caches.keys()) {
    if (name.startsWith(prefix) && name !== version) await caches.delete(name);
  }
})()));
worker.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== worker.location.origin) return;
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith((async () => {
      const cache = await caches.open(version);
      const stored = await cache.match(request);
      if (stored) return stored;
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone()).catch(() => {});
      return response;
    })());
  } else if (request.mode === 'navigate' && routes.has(url.pathname)) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.status < 500) return response;
      } catch { /* Use the installed shell when the connection drops. */ }
      const cache = await caches.open(version);
      return await cache.match(url.pathname, { ignoreVary: true }) || Response.error();
    })());
  }
});
