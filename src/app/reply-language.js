import { detectLanguage } from "../core/language-detection.js";

const VALID = new Set(["auto", "en", "hi", "hinglish"]);

// Re-export the shared detector so voice and text always agree.
export const detectReplyLanguage = detectLanguage;

export function resolveReplyLanguage(input, override = "auto", preferred = "auto") {
  if (VALID.has(override) && override !== "auto") return override;
  if (VALID.has(preferred) && preferred !== "auto") return preferred;
  return detectLanguage(input);
}

export function isReplyLanguage(value) {
  return VALID.has(value);
}

// Spoken language commands must move listening language, reply language and
// the saved per-mode profile together. Otherwise a pinned listen language
// silently wins over the command as soon as recognition restarts.
const LANGUAGE_COMMANDS = Object.freeze({
  "language-hi": Object.freeze({ reply: "hi", profile: "hi-IN", listen: "hi-IN", adaptive: "", message: "hindi", voice: "hi" }),
  "language-en": Object.freeze({ reply: "en", profile: "en-IN", listen: "en-IN", adaptive: "", message: "english", voice: "en" }),
  "language-hinglish": Object.freeze({ reply: "hinglish", profile: "auto", listen: "en-IN", adaptive: "en-IN", message: "hinglish", voice: "hinglish" }),
  "language-auto": Object.freeze({ reply: "auto", profile: "auto", listen: null, adaptive: "", message: "auto", voice: "en" })
});

export function languageCommandState(action) {
  const state = LANGUAGE_COMMANDS[action];
  return state ? { ...state } : null;
}

// Precedence: an explicit listen language wins, then the language detected in
// auto mode, then the reply language. Kept pure so the precedence is testable.
export function resolveRecognitionLanguage(profileLanguage = "auto", adaptive = "", replyLanguage = "auto") {
  if (profileLanguage === "hi-IN" || profileLanguage === "en-IN") return profileLanguage;
  if (adaptive === "hi-IN" || adaptive === "en-IN") return adaptive;
  return replyLanguage === "hi" ? "hi-IN" : "en-IN";
}
