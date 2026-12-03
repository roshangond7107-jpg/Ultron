/**
 * Read-only environment diagnostics. Never writes storage or requests permissions.
 */
export function runDiagnostics(env = globalThis) {
  const nav = env.navigator || {};
  const doc = env.document;
  let storage = false;
  try {
    // Probe only for the read API; do not write even a temporary diagnostic key.
    storage = typeof env.localStorage?.getItem === "function";
  } catch { storage = false; }
  return Object.freeze({
    secureContext: Boolean(env.isSecureContext),
    storage,
    serviceWorker: Boolean(nav.serviceWorker),
    speechRecognition: Boolean(env.SpeechRecognition || env.webkitSpeechRecognition),
    speechSynthesis: Boolean(env.speechSynthesis),
    cameraApi: Boolean(nav.mediaDevices?.getUserMedia),
    notificationsApi: Boolean(env.Notification),
    online: nav.onLine !== false,
    documentReady: Boolean(doc?.readyState)
  });
}
