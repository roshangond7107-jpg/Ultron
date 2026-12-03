const C = 'oracle-v16';
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(['./','index.html','manifest.json','icon-192.png','icon-512.png','src/runtime/boot.js','src/study/study-workspace.js','src/runtime/device-capabilities.js','src/runtime/diagnostics.js','src/ai/identity-profiles.js','src/ai/conversation-engine.js','src/agents/agent-orchestrator.js','src/memory/memory-store.js','src/memory/conversation-store.js','src/memory/context-retrieval.js','src/tools/tool-registry.js','src/ui/futuristic.css','src/ui/memory-dashboard.js','src/ui/premium-dashboard.css','src/ui/premium-dashboard.js'])).then(() => self.skipWaiting())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok){ const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); } return r; }).catch(() => caches.match(e.request)));
});
