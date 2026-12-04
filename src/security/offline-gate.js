/** Explicit, short-lived permission for app initiated network access. */
const STORAGE_KEY = "oracle:online-until";
const DEFAULT_DURATION = 15 * 60 * 1000;

export function createOfflineGate({ storage, now = () => Date.now(), durationMs = DEFAULT_DURATION, onChange = () => {} } = {}) {
  if (storage === undefined) { try { storage = globalThis.sessionStorage; } catch { storage = null; } }
  const duration = Math.max(60_000, Math.min(60 * 60 * 1000, Number(durationMs) || DEFAULT_DURATION));
  let onlineUntil = 0;
  try {
    const saved = Number(storage?.getItem(STORAGE_KEY));
    if (Number.isFinite(saved) && saved > now()) onlineUntil = saved;
    else storage?.removeItem(STORAGE_KEY);
  } catch {}
  let timer = null;
  const notify = () => { try { onChange(isOnline()); } catch {} };
  function isOnline() {
    if (onlineUntil > now()) return true;
    if (onlineUntil) goOffline();
    return false;
  }
  function goOnline(phrase) {
    if (String(phrase ?? "").trim().toLowerCase() !== "go online") return false;
    onlineUntil = now() + duration;
    try { storage?.setItem(STORAGE_KEY, String(onlineUntil)); } catch {}
    clearTimeout(timer);
    timer = setTimeout(() => goOffline(), duration + 5);
    timer?.unref?.();
    notify();
    return true;
  }
  function goOffline() {
    const changed = onlineUntil > 0;
    onlineUntil = 0;
    clearTimeout(timer);
    timer = null;
    try { storage?.removeItem(STORAGE_KEY); } catch {}
    if (changed) notify();
    return true;
  }
  function remainingMs() { return isOnline() ? Math.max(0, onlineUntil - now()) : 0; }
  return Object.freeze({ isOnline, goOnline, goOffline, remainingMs, durationMs: duration });
}
