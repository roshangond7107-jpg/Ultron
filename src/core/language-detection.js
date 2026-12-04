const DEVANAGARI = /[\\u0900-\\u097F]/u;
const HINGLISH_MARKERS = /\\b(kya|kaise|hai|hain|mujhe|mera|meri|kr|karo|karna|btao|batao|nahi|nahin|haan|achha|theek|kyu|kyun|tum|aap|abhi|kuch|kro|ka|ki|ko|se|mein|mai)\\b/i;

/**
 * Detect the language of a short user message for reply-language selection.
 * Returns "hi" for Devanagari Hindi, "hinglish" for common Roman-Hindi markers,
 * and "en" as the safe default for English or unrecognized text.
 */
export function detectLanguage(input) {
  const text = typeof input === "string" ? input : input == null ? "" : String(input);
  if (DEVANAGARI.test(text)) return "hi";
  if (HINGLISH_MARKERS.test(text)) return "hinglish";
  return "en";
}
