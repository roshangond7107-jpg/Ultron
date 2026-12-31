const KEY = "oracle_voice_wake_phrase";
const DEFAULTS = Object.freeze({ enabled: false, phrase: "hey oracle" });
const DEFAULT_WAKE_ALIASES = Object.freeze([
  "hey oracle",
  "hi oracle",
  "hello oracle",
  "ok oracle",
  "okay oracle",
  "hey ultron",
  "oracle",
  "wake",
  "हे ओरेकल",
  "ओरेकल"
]);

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

function matchLeadingWakePhrase(text, phrase) {
  const normalized = text.replace(/^[\s,.:;!?-]+/u, "");
  const lowerPhrase = phrase.toLocaleLowerCase();
  const lowerText = normalized.toLocaleLowerCase();
  // Allow optional comma/punctuation right after greeting word ("Hey, Oracle").
  if (lowerPhrase === "hey oracle" || lowerPhrase === "hi oracle" || lowerPhrase === "ok oracle" || lowerPhrase === "okay oracle" || lowerPhrase === "hello oracle") {
    const [lead, target] = lowerPhrase.split(" ");
    const pattern = new RegExp(`^${lead}[\\s,.:;!?-]+${target}(?=$|[\\s,.:;!?-]+)`, "iu");
    const m = normalized.match(pattern);
    if (!m) return null;
    return normalized.slice(m[0].length).replace(/^[\s,.:;!?-]+/u, "").trim();
  }
  if (!lowerText.startsWith(lowerPhrase)) return null;
  const boundary = normalized.slice(phrase.length, phrase.length + 1);
  if (boundary && !/[\s,.:;!?-]/u.test(boundary)) return null;
  return normalized.slice(phrase.length).replace(/^[\s,.:;!?-]+/u, "").trim();
}

export function extractWakePhraseCommand(transcript, settings = DEFAULTS) {
  const text = typeof transcript === "string" ? transcript.trim() : "";
  const config = normalizeWakePhraseSettings(settings);
  if (!text || !config.enabled) return text;
  const primary = config.phrase.toLocaleLowerCase();
  const candidates = primary === DEFAULTS.phrase
    ? DEFAULT_WAKE_ALIASES
    : [config.phrase];
  for (const phrase of candidates) {
    const extracted = matchLeadingWakePhrase(text, phrase);
    if (extracted !== null) return extracted;
  }
  return null;
}
