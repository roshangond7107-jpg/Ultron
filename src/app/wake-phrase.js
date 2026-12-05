const KEY = "oracle_voice_wake_phrase";
const DEFAULTS = Object.freeze({ enabled: false, phrase: "hey oracle" });

export function normalizeWakePhraseSettings(value) {
  const phrase = typeof value?.phrase === "string" ? value.phrase.trim().replace(/\s+/g, " ").slice(0, 40) : DEFAULTS.phrase;
  return { enabled: value?.enabled === true, phrase: phrase || DEFAULTS.phrase };
}

export function readWakePhraseSettings(storage = globalThis.localStorage) {
  try { return normalizeWakePhraseSettings(JSON.parse(storage?.getItem(KEY) || "{}")); }
  catch { return { ...DEFAULTS }; }
}

export function writeWakePhraseSettings(patch, storage = globalThis.localStorage) {
  const next = normalizeWakePhraseSettings({ ...readWakePhraseSettings(storage), ...patch });
  try { storage?.setItem(KEY, JSON.stringify(next)); } catch {}
  return next;
}

export function extractWakePhraseCommand(transcript, settings = DEFAULTS) {
  const text = typeof transcript === "string" ? transcript.trim() : "";
  const config = normalizeWakePhraseSettings(settings);
  if (!text || !config.enabled) return text;
  const phrase = config.phrase.toLocaleLowerCase();
  const candidate = text.toLocaleLowerCase();
  if (!candidate.startsWith(phrase)) return null;
  const boundary = text.slice(config.phrase.length, config.phrase.length + 1);
  if (boundary && !/[\s,.:!?]/u.test(boundary)) return null;
  return text.slice(config.phrase.length).replace(/^[\s,.:!?]+/u, "").trim();
}
