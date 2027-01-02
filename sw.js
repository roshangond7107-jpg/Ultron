const C = 'oracle-f9632673af99';
const PDFJS_CACHE = 'oracle-pdfjs-4.10.38';
const OCR_CACHE = 'oracle-tesseract-6.0.1';
let networkModeUpdates = Promise.resolve();
self.addEventListener('message', e => {
  if (!e.data) return;
  if (e.data.type === 'ORACLE_SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (e.data.type !== 'ORACLE_NETWORK_MODE') return;
  const update = async () => {
    const c = await caches.open('oracle-settings');
    const key = new URL('__oracle_network_mode__', self.registration.scope).toString();
    const current = await c.match(key);
    let currentRevision = 0;
    if (current) {
      try { currentRevision = Number((await current.json()).revision) || 0; }
      catch { currentRevision = 0; }
    }
    const revision = Number(e.data.revision) || Date.now() * 1000;
    if (revision < currentRevision) return;
    const requestedUntil = Number(e.data.onlineUntil);
    const onlineUntil = !e.data.offline && Number.isFinite(requestedUntil) && requestedUntil > Date.now() ? requestedUntil : 0;
    await c.put(key, new Response(JSON.stringify({ revision, onlineUntil })));
  };
  networkModeUpdates = networkModeUpdates.then(update, update);
  e.waitUntil(networkModeUpdates);
});
self.addEventListener('install', e => e.waitUntil(Promise.all([
  caches.open(C).then(c => c.addAll(['./','index.html','manifest.json','icon-192.png','icon-512.png','src/ui/assets/ultron-orb.png','src/runtime/boot.js','src/runtime/pwa-update.js','src/ui/pwa-update-banner.js','src/ai/provider-router.js','src/ai/provider-consent.js','src/runtime/device-profile.js','src/ui/approval-center.js','src/runtime/windows-agent-client.js','src/study/study-workspace.js','src/study/document-store.js','src/study/pdf-chunker.js','src/study/pdf-extraction.js','src/study/docx-reader.js','src/study/pptx-reader.js','src/study/xlsx-reader.js','src/study/office-xml.js','src/study/document-citations.js','src/study/document-insights.js','src/study/document-flashcards.js','src/study/document-compare.js','src/study/document-read-aloud.js','src/study/approved-folders.js','src/study/ocr-reader.js','src/study/ocr-quality.js','src/study/screen-context.js','vendor/tesseract/tesseract.min.js','vendor/tesseract/worker.min.js','src/study/text-reader.js','src/study/spreadsheet-export.js','src/study/report-export.js','src/study/document-table-store.js','vendor/jszip/jszip.min.js','vendor/jszip/LICENSE.markdown','src/study/knowledge-schema.js','src/study/knowledge-store.js','src/study/knowledge-chunker.js','src/study/knowledge-ingest.js','src/study/knowledge-retrieval.js','src/study/local-knowledge-search.js','src/research/web-research.js','src/research/briefings-and-handoff.js','src/runtime/device-capabilities.js','src/runtime/diagnostics.js','src/runtime/capability-matrix.js','src/runtime/proactive-scheduler.js','src/ai/identity-profiles.js','src/ai/conversation-engine.js','src/ai/conversation-context.js','src/ai/local-router.js','src/ai/local-assistant-reply.js','src/ai/local-model-benchmark.js','src/agents/agent-orchestrator.js','src/agents/app-workflows.js','src/agents/routine-builder.js','src/ui/routine-builder-panel.js','src/agents/task-manager.js','src/agents/task-journal.js','src/agents/task-journal-event-sink.js','src/agents/task-recovery.js','src/agents/task-event-client.js','src/memory/memory-store.js','src/memory/personal-memory.js','src/memory/conversation-store.js','src/memory/chat-threads.js','src/ui/chat-history-panel.js','src/ui/voice-mode-overlay.js','src/ui/voice-mini-transcript.js','src/ui/streaming-reply.js','src/ui/prompt-history.js','src/ui/code-blocks.js','src/ui/shortcuts-modal.js','src/ui/header-status-orb.js','src/memory/context-retrieval.js','src/tools/tool-registry.js','src/security/permissions.js','src/security/autonomy-policy.js','src/security/audit-log.js','src/security/encrypted-backup.js','src/ui/encrypted-backup-panel.js','src/security/offline-gate.js','src/security/fetch-gate.js','src/security/session-registry.js','src/security/emergency-lock.js','src/core/command-contract.js','src/core/language-detection.js','src/core/mode-manager.js','src/ui/futuristic.css','src/ui/memory-dashboard.js','src/ui/windows-agent-panel.js','src/ui/emergency-lock-control.js','src/ui/error-guidance.js','src/ui/premium-dashboard.css','src/ui/premium-refinement.css','src/ui/oracle-v2.css','src/ui/oracle-shell-v3.css','src/ui/shell/themes.css','src/ui/jarvis-hud.css','src/ui/oracle-v2-unified.css','src/ui/shell/v2-system.js','src/ui/theme-controller.js','src/ui/shell/intelligence-core.js','src/ui/shell/nav-rail.js','src/ui/shell/status-layer.js','src/ui/shell/context-detector.js','src/ui/shell/neural-universe.js','src/ui/shell/task-dashboard.js','src/ui/shell/home-experience.js','src/ui/premium-dashboard.js','src/ui/study-hub-panel.js','src/app/main.js','src/app/legacy-store.js','src/app/mode-manager.js','src/app/safe-calculator.js','src/app/chatgpt-command.js','src/app/speech-results.js','src/security/audit-client.js','src/app/command-language.js','src/app/reply-language.js','src/app/speech-transcript.js','src/app/voice-fallback.js','src/app/voice-localization.js','src/app/voice-preview.js','src/app/voice-profile.js','src/app/wake-phrase.js','src/app/wake-trigger.js','src/app/speech-output.js','src/app/voice-commands.js','src/app/voice-output.js','src/app/voice-replies.js','src/app/voice-session.js','src/app/voice-settings.js','src/app/local-whisper-bridge.js'])),
  caches.open(PDFJS_CACHE).then(c => c.addAll([
    'vendor/pdfjs/4.10.38/pdf.min.mjs',
    'vendor/pdfjs/4.10.38/pdf.worker.min.mjs',
    'vendor/pdfjs/4.10.38/LICENSE'
  ]).catch(() => caches.delete(PDFJS_CACHE)))
])));
self.addEventListener('activate', e => e.waitUntil((async () => { const names = await caches.keys(); await Promise.all(names.filter(name => name.startsWith('oracle-') && name !== C && name !== PDFJS_CACHE && name !== OCR_CACHE && name !== 'oracle-settings').map(name => caches.delete(name))); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  e.respondWith((async () => {
    await networkModeUpdates;
    const settings = await caches.open('oracle-settings');
    const key = new URL('__oracle_network_mode__', self.registration.scope).toString();
    const mode = await settings.match(key);
    let onlineUntil = 0;
    if (mode) {
      const raw = await mode.text();
      try {
        const parsed = JSON.parse(raw);
        onlineUntil = parsed && typeof parsed === 'object' ? Number(parsed.onlineUntil) : Number(parsed);
      }
      catch { onlineUntil = Number(raw); }
    }
    const online = Number.isFinite(onlineUntil) && onlineUntil > Date.now();
    if (!online && mode) await settings.put(key, new Response(JSON.stringify({ revision: Date.now() * 1000, onlineUntil: 0 })));
    if (!online) {
      if (url.origin === 'http://127.0.0.1:4317') {
        try { return await fetch(e.request); } catch { return new Response('Local Windows helper is unavailable.', { status: 503 }); }
      }
      if (url.origin === location.origin && ['127.0.0.1', 'localhost'].includes(location.hostname) && ['/api/health', '/api/providers', '/api/chat'].includes(url.pathname)) {
        try { return await fetch(e.request); } catch { return new Response('Local ORACLE AI gateway is unavailable.', { status: 503 }); }
      }
      if (url.origin !== location.origin || e.request.method !== 'GET' || url.pathname.startsWith('/api/')) return new Response('Offline mode: network requests are blocked.', { status: 503 });
      // Same-origin app-shell files are safe to fetch: the privacy gate is for
      // external services and API/data requests, not for loading ORACLE itself.
      // Try the hosted app first so deployments can update even while external
      // network access remains disabled; use the local cache when disconnected.
      try {
        const response = await fetch(e.request);
        if (response.ok) {
          const copy = response.clone();
          const targetCache = url.pathname.includes('/vendor/tesseract/') ? OCR_CACHE : C;
          caches.open(targetCache).then(cache => cache.put(e.request, copy));
          return response;
        }
      } catch { /* Fall back to the offline app-shell cache below. */ }
      const cache = await caches.open(C);
      const cached = await cache.match(e.request);
      if (cached) return cached;
      const pdfjsCache = await caches.open(PDFJS_CACHE);
      const pdfCached = await pdfjsCache.match(e.request);
      if (pdfCached) return pdfCached;
      const ocrCache = await caches.open(OCR_CACHE);
      return (await ocrCache.match(e.request)) || new Response('Offline mode: this resource is not cached.', { status: 503 });
    }
    if (url.origin !== location.origin || e.request.method !== 'GET' || url.pathname.startsWith('/api/')) {
      try { return await fetch(e.request); } catch { return new Response('Network request failed.', { status: 503 }); }
    }
    try {
      const response = await fetch(e.request);
      if (response.ok) {
        const copy = response.clone();
        const targetCache = url.pathname.includes('/vendor/tesseract/') ? OCR_CACHE : C;
        caches.open(targetCache).then(cache => cache.put(e.request, copy));
      }
      return response;
    } catch {
      const cache = await caches.open(C);
      const cached = await cache.match(e.request);
      if (cached) return cached;
      const ocrCache = await caches.open(OCR_CACHE);
      return (await ocrCache.match(e.request)) || new Response('This resource is not available offline.', { status: 503 });
    }
  })());
});
