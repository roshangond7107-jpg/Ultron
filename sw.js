const C = 'oracle-v93';
self.addEventListener('message', e => {
  if (!e.data || e.data.type !== 'ORACLE_NETWORK_MODE') return;
  e.waitUntil(caches.open('oracle-settings').then(async c => {
    const key = new URL('__oracle_network_mode__', self.registration.scope).toString();
    if (e.data.offline) await c.put(key, new Response('offline'));
    else await c.delete(key);
  }));
});
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(['./','index.html','manifest.json','icon-192.png','icon-512.png','src/runtime/boot.js','src/study/study-workspace.js','src/study/focus-timer.js','src/study/timetable-import.js','src/study/timetable-tools.js','src/study/study-analytics-export.js','src/study/reminder-quiet-hours.js','src/study/pdf-extraction.js','src/study/document-store.js','src/study/pdf-chunker.js','src/study/document-citations.js','vendor/pdfjs/pdf.min.mjs','vendor/pdfjs/pdf.worker.min.mjs','vendor/pdfjs/LICENSE','vendor/jszip/jszip.min.js','vendor/jszip/LICENSE.markdown','src/study/docx-reader.js','src/study/pptx-reader.js','src/study/spreadsheet-reader.js','src/study/text-reader.js','src/study/ocr-reader.js','src/study/ocr-quality.js','src/study/knowledge-chunker.js','src/study/knowledge-schema.js','src/study/knowledge-store.js','src/study/knowledge-ingest.js','src/study/knowledge-retrieval.js','src/study/knowledge-evaluation.js','src/ui/command-palette.js','src/ui/form-fill-preview.js','src/ui/screen-understanding-preview.js','src/ui/quick-actions.js','src/ui/youtube-search.js','src/ui/browser-search.js','src/ui/message-drafts.js','src/ui/message-dictation.js','src/ui/communication-handoff.js','src/study/grounded-answer.js','src/study/simple-explainer.js','src/study/document-summary.js','vendor/tesseract/tesseract.min.js','vendor/tesseract/worker.min.js','src/runtime/device-capabilities.js','src/runtime/diagnostics.js','src/ai/identity-profiles.js','src/ai/conversation-engine.js','src/agents/agent-orchestrator.js','src/memory/memory-store.js','src/memory/conversation-store.js','src/memory/context-retrieval.js','src/tools/tool-registry.js','src/ui/futuristic.css','src/ui/memory-dashboard.js','src/ui/premium-dashboard.css','src/ui/premium-dashboard.js','src/ui/contact-picker.js','src/ui/message-preview.js','src/app/main.js','src/app/legacy-store.js','src/app/mode-manager.js','src/app/safe-calculator.js','src/app/permission-prompt.js','src/app/permission-prompt.css','src/app/voice-profile.js','src/ui/activity-history.js','src/ui/network-status.js','src/ui/onboarding.js','src/ui/display-preferences.js','src/ui/settings-backup.js','src/app/notification-preferences.js','src/app/speech-transcript.js','src/app/voice-preview.js','src/app/command-language.js','src/app/wake-phrase.js','src/app/reply-language.js','src/app/voice-fallback.js'])).then(() => self.skipWaiting())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  e.respondWith((async () => {
    const settings = await caches.open('oracle-settings');
    const key = new URL('__oracle_network_mode__', self.registration.scope).toString();
    const mode = await settings.match(key);
    if (mode && (await mode.text()) === 'offline') return (await caches.match(e.request)) || new Response('Offline mode: this resource is not cached.', { status: 503 });
    try {
      const response = await fetch(e.request);
      if (response.ok) { const copy = response.clone(); caches.open(C).then(cache => cache.put(e.request, copy)); }
      return response;
    } catch { return (await caches.match(e.request)) || new Response('This resource is not available offline.', { status: 503 }); }
  })());
});
