/**
 * Read-only environment diagnostics. Never requests device permissions.
 */
export function runDiagnostics(env = globalThis) {
  const nav = env.navigator || {};
  const doc = env.document;
  let storage = false;
  try {
    const key = "__ultron_diagnostic__";
    env.localStorage?.setItem(key, "1");
    storage = env.localStorage?.getItem(key) === "1";
    env.localStorage?.removeItem(key);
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
