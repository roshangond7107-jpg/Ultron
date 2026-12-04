const C = 'oracle-v33';
self.addEventListener('message', e => {
  if (!e.data || e.data.type !== 'ORACLE_NETWORK_MODE') return;
  e.waitUntil(caches.open('oracle-settings').then(async c => {
    const key = new URL('__oracle_network_mode__', self.registration.scope).toString();
    const onlineUntil = Number(e.data.onlineUntil);
    if (e.data.offline || !Number.isFinite(onlineUntil) || onlineUntil <= Date.now()) await c.delete(key);
    else await c.put(key, new Response(String(onlineUntil)));
  }));
});
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(['./','index.html','manifest.json','icon-192.png','icon-512.png','src/runtime/boot.js','src/study/study-workspace.js','src/runtime/device-capabilities.js','src/runtime/diagnostics.js','src/ai/identity-profiles.js','src/ai/conversation-engine.js','src/agents/agent-orchestrator.js','src/memory/memory-store.js','src/memory/conversation-store.js','src/memory/context-retrieval.js','src/tools/tool-registry.js','src/security/permissions.js','src/security/audit-log.js','src/security/offline-gate.js','src/core/command-contract.js','src/ui/futuristic.css','src/ui/memory-dashboard.js','src/ui/premium-dashboard.css','src/ui/premium-dashboard.js'])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  e.respondWith((async () => {
    const settings = await caches.open('oracle-settings');
    const key = new URL('__oracle_network_mode__', self.registration.scope).toString();
    const mode = await settings.match(key);
    const onlineUntil = mode ? Number(await mode.text()) : 0;
    const online = Number.isFinite(onlineUntil) && onlineUntil > Date.now();
    if (!online && mode) await settings.delete(key);
    if (!online) {
      if (url.origin !== location.origin || e.request.method !== 'GET' || url.pathname.startsWith('/api/')) return new Response('Offline mode: network requests are blocked.', { status: 503 });
      return (await caches.match(e.request)) || new Response('Offline mode: this resource is not cached.', { status: 503 });
    }
    if (url.origin !== location.origin || e.request.method !== 'GET' || url.pathname.startsWith('/api/')) {
      try { return await fetch(e.request); } catch { return new Response('Network request failed.', { status: 503 }); }
    }
    try {
      const response = await fetch(e.request);
      if (response.ok) { const copy = response.clone(); caches.open(C).then(cache => cache.put(e.request, copy)); }
      return response;
    } catch { return (await caches.match(e.request)) || new Response('This resource is not available offline.', { status: 503 }); }
  })());
});
