const VALID = new Set(["auto", "en", "hi", "hinglish"]);

export function detectReplyLanguage(input) {
  const value = String(input || "");
  if (/[\u0900-\u097F]/.test(value)) return "hi";
  if (/\b(kya|kaise|hai|hain|mujhe|mera|meri|kr|karo|karna|btao|batao|nahi|nahin|haan|achha|theek|kyu|kyun|tum|aap|abhi|kuch|kro|ka|ki|ko|se|mein|mai)\b/i.test(value)) return "hinglish";
  return "en";
}

export function resolveReplyLanguage(input, override = "auto", preferred = "auto") {
  if (VALID.has(override) && override !== "auto") return override;
  if (VALID.has(preferred) && preferred !== "auto") return preferred;
  return detectReplyLanguage(input);
}
