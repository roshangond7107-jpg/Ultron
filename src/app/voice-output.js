// Pure text-to-speech helpers: chunk long replies and pick a matching voice.

export const MAX_SPEECH_CHUNK = 180;
const DEVANAGARI = /[\u0900-\u097F]/u;

export function detectSpeechLanguage(text, preferred = "auto") {
  if (preferred === "hi-IN" || preferred === "en-IN") return preferred;
  return DEVANAGARI.test(String(text || "")) ? "hi-IN" : "en-IN";
}

function hardSplit(value, maxLength) {
  const chunks = [];
  let rest = value;
  while (rest.length > maxLength) {
    let cut = rest.lastIndexOf(" ", maxLength);
    if (cut < Math.floor(maxLength * 0.6)) cut = maxLength;
    chunks.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) chunks.push(rest);
  return chunks;
}

/**
 * Split a reply into speakable chunks without dropping words.
 * Long sentences are broken at commas/spaces, then hard-cut as a last resort.
 */
export function splitSpeechText(text, maxLength = MAX_SPEECH_CHUNK) {
  const value = String(text ?? "").replace(/\r\n?/g, "\n").trim();
  if (!value) return [];
  const limit = Number.isFinite(maxLength) && maxLength >= 40 ? Math.floor(maxLength) : MAX_SPEECH_CHUNK;
  const sentences = value.split(/(?<=[.!?।])\s+|\n+/u).map(part => part.trim()).filter(Boolean);
  const chunks = [];
  for (const sentence of sentences) {
    if (sentence.length <= limit) { chunks.push(sentence); continue; }
    const pieces = sentence.split(/(?<=[,;:])\s+/u).map(part => part.trim()).filter(Boolean);
    let buffer = "";
    for (const piece of pieces.length ? pieces : [sentence]) {
      if (piece.length > limit) {
        if (buffer) { chunks.push(buffer); buffer = ""; }
        chunks.push(...hardSplit(piece, limit));
        continue;
      }
      if ((buffer + " " + piece).trim().length > limit) {
        if (buffer) chunks.push(buffer);
        buffer = piece;
      } else {
        buffer = (buffer + " " + piece).trim();
      }
    }
    if (buffer) chunks.push(buffer);
  }
  return chunks.filter(Boolean);
}

function languageBase(lang) {
  return String(lang || "").toLowerCase().replace("_", "-").split("-")[0];
}

/**
 * Pick the best installed voice for the reply.
 * Explicit voiceURI wins; otherwise prefer an exact language match, then the
 * same base language, then a sensible English/Hindi fallback.
 */
export function pickSpeechVoice(voices, { lang = "auto", voiceURI = "", text = "" } = {}) {
  const list = Array.isArray(voices) ? voices.filter(voice => voice && typeof voice.voiceURI === "string") : [];
  if (!list.length) return null;
  if (voiceURI) {
    const exact = list.find(voice => voice.voiceURI === voiceURI);
    if (exact) return exact;
  }
  const target = detectSpeechLanguage(text, lang);
  const base = languageBase(target);
  const normalized = voice => String(voice.lang || "").toLowerCase().replace("_", "-");
  const exactMatch = list.find(voice => normalized(voice) === target.toLowerCase());
  if (exactMatch) return exactMatch;
  const sameBase = list.find(voice => languageBase(voice.lang) === base);
  if (sameBase) return sameBase;
  const fallbackBase = base === "hi" ? "en" : "hi";
  return list.find(voice => languageBase(voice.lang) === fallbackBase) || list[0];
}
