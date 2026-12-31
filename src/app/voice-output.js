// Pure text-to-speech helpers: sanitize markdown, chunk long replies, and pick the most natural voice.

export const MAX_SPEECH_CHUNK = 180;
const DEVANAGARI = /[\u0900-\u097F]/u;
const NATURAL_VOICE_RE = /\b(natural|neural|multilingual|online\s*\(natural\)|aria|jenny|guy|sonia|libby|neerja|swara|madhur|prabhat)\b/i;
const GOOGLE_VOICE_RE = /\bgoogle\b/i;
const ENHANCED_VOICE_RE = /\b(enhanced|premium|siri|heera|ravi|samantha|daniel|karen)\b/i;

/**
 * Strip markdown syntax, raw URLs, and UI glyphs so speech sounds natural
 * instead of reading symbols like "asterisk" or "backtick" out loud.
 */
export function sanitizeSpeechText(text) {
  let value = String(text ?? "").replace(/\r\n?/g, "\n");
  if (!value.trim()) return "";
  // Drop fenced code blocks from speech to avoid reading raw syntax verbatim.
  value = value.replace(/```[\s\S]*?```/g, " Code snippet omitted. ");
  // Convert markdown links [label](url) to just their spoken label.
  value = value.replace(/\[([^\]]+)\]\((?:https?:\/\/|file:\/\/\/)[^)]+\)/gi, "$1");
  // Remove bare http/https/file URLs.
  value = value.replace(/(?:https?:\/\/|file:\/\/\/)\S+/gi, "");
  // Strip inline markdown markers while preserving words.
  value = value.replace(/\*\*([^*]+)\*\*/g, "$1");
  value = value.replace(/\*([^*\n]+)\*/g, "$1");
  value = value.replace(/`([^`]+)`/g, "$1");
  value = value.replace(/^\s{0,3}#{1,6}\s+/gm, "");
  value = value.replace(/^\s*[-•*]\s+/gm, "");
  // Humanize common UI glyphs.
  value = value.replace(/\s*→\s*/g, " to ");
  value = value.replace(/\s*·\s*/g, ", ");
  value = value.replace(/[⟡◈✧◫▤⌘⚙△⊘]/g, "");
  return value.replace(/[ \t]{2,}/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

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
  const value = sanitizeSpeechText(text);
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

function voiceQualityScore(voice) {
  const name = String(voice?.name || "");
  if (NATURAL_VOICE_RE.test(name)) return 30;
  if (GOOGLE_VOICE_RE.test(name)) return 20;
  if (ENHANCED_VOICE_RE.test(name)) return 10;
  return 0;
}

function pickBestVoice(candidates) {
  if (!candidates.length) return null;
  let best = candidates[0];
  let bestScore = voiceQualityScore(best);
  for (let i = 1; i < candidates.length; i++) {
    const score = voiceQualityScore(candidates[i]);
    if (score > bestScore) {
      best = candidates[i];
      bestScore = score;
    }
  }
  return best;
}

/**
 * Pick the best, most natural installed voice for the reply.
 * Explicit voiceURI wins; otherwise prefer an exact language match, then the
 * same base language, then a sensible English/Hindi fallback — ranked by
 * neural/natural voice quality within each tier.
 */
export function pickSpeechVoice(voices, { lang = "auto", voiceURI = "", text = "" } = {}) {
  const list = Array.isArray(voices) ? voices.filter(voice => voice && typeof voice.voiceURI === "string") : [];
  if (!list.length) return null;
  if (voiceURI) {
    const exact = list.find(voice => voice.voiceURI === voiceURI);
    if (exact) return exact;
  }
  const target = detectSpeechLanguage(text, lang).toLowerCase();
  const base = languageBase(target);
  const normalized = voice => String(voice.lang || "").toLowerCase().replace("_", "-");
  const exactMatches = list.filter(voice => normalized(voice) === target);
  if (exactMatches.length) return pickBestVoice(exactMatches);
  const sameBase = list.filter(voice => languageBase(voice.lang) === base);
  if (sameBase.length) return pickBestVoice(sameBase);
  const fallbackBase = base === "hi" ? "en" : "hi";
  const fallbackMatches = list.filter(voice => languageBase(voice.lang) === fallbackBase);
  return pickBestVoice(fallbackMatches) || pickBestVoice(list);
}
