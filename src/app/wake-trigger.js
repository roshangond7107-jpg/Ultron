export const WAKE_SHORTCUT_LABEL = "Ctrl+Alt+O";

const ALLOWED_WAKE_SOURCES = new Set(["hotkey", "tray", "shortcut"]);

export function matchesWakeShortcut(event) {
  if (!event || event.repeat) return false;
  const ctrl = Boolean(event.ctrlKey);
  const alt = Boolean(event.altKey);
  const shift = Boolean(event.shiftKey);
  const meta = Boolean(event.metaKey);
  const key = typeof event.key === "string" ? event.key.toLowerCase() : "";
  return ctrl && alt && !shift && !meta && key === "o";
}

export function consumeWakeUrlParam(locationObj = globalThis.location, historyObj = globalThis.history) {
  if (!locationObj || typeof locationObj.search !== "string") return null;
  let params;
  try {
    params = new URLSearchParams(locationObj.search);
  } catch {
    return null;
  }
  const raw = params.get("wake");
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  params.delete("wake");

  if (typeof historyObj?.replaceState === "function") {
    const remaining = params.toString();
    const nextUrl = `${locationObj.pathname || "/"}${remaining ? `?${remaining}` : ""}${locationObj.hash || ""}`;
    try {
      historyObj.replaceState(null, "", nextUrl);
    } catch {}
  }

  return ALLOWED_WAKE_SOURCES.has(normalized) ? normalized : "tray";
}

export function triggerWakeFallback({
  source = "shortcut",
  speechOutput = null,
  startVoice = null,
  voice = null,
  commandInput = null,
  status = () => {}
} = {}) {
  try {
    speechOutput?.cancel?.();
  } catch {}

  try {
    commandInput?.focus?.();
  } catch {}

  const cleanSource = ALLOWED_WAKE_SOURCES.has(source) ? source : "shortcut";
  const sourceLabel = cleanSource === "hotkey"
    ? `Global hotkey (${WAKE_SHORTCUT_LABEL})`
    : (cleanSource === "tray" ? "System tray" : `Shortcut (${WAKE_SHORTCUT_LABEL})`);

  if (voice && typeof startVoice === "function") {
    status(`${sourceLabel} ready — speak or type a command.`);
    try {
      const pending = startVoice(false);
      if (pending && typeof pending.catch === "function") {
        pending.catch(() => {
          status(`${sourceLabel} ready — type your command below.`);
        });
      }
      return { ok: true, mode: "voice", source: cleanSource };
    } catch {
      status(`${sourceLabel} ready — type your command below.`);
      return { ok: true, mode: "text", source: cleanSource };
    }
  }

  status(`${sourceLabel} ready — type your command below.`);
  return { ok: true, mode: "text", source: cleanSource };
}
