// Deterministic voice-control phrases (English, Hindi and Hinglish).
// These are checked before the normal command engine so voice can always be
// stopped, muted or switched without depending on command parsing.

const RULES = [
  [/^stop (?:the )?(?:voice|listening|microphone|mic)(?: input)?$/i, "stop-listening"],
  [/^(?:stop listening|listening band karo|sunna band karo|sunna band|mic band karo)$/i, "stop-listening"],
  [/^(?:सुनना बंद करो|सुनना बंद|माइक बंद करो|सुनाई देना बंद करो)$/u, "stop-listening"],
  [/^(?:cancel voice|cancel listening|voice cancel karo)$/i, "cancel-listening"],
  [/^(?:stop (?:talking|speaking)|pause speaking|be quiet|ok stop|chup ho jao|chup karo|ruk jao|bolna band karo|awaaz band karo)$/i, "stop-speaking"],
  [/^(?:बोलना बंद करो|चुप हो जाओ|चुप रहो|रुक जाओ|आवाज़ बंद करो)$/u, "stop-speaking"],
  [/^(?:mute|mute yourself|mute replies|speech off|awaaz band)$/i, "mute"],
  [/^(?:आवाज़ बंद)$/u, "mute"],
  [/^(?:unmute|unmute yourself|speech on|awaaz chalu karo)$/i, "unmute"],
  [/^(?:आवाज़ चालू करो)$/u, "unmute"],
  [/^(?:voice help|voice commands|what can i say|voice guide)$/i, "voice-help"],
  [/^(?:वॉइस कमांड|वॉइस हेल्प)$/u, "voice-help"],
  [/^(?:(?:speak|reply|answer|talk) in hindi|hindi (?:mein|me) bolo|hindi mode)$/i, "language-hi"],
  [/^(?:हिंदी में बोलो|हिंदी में जवाब दो|हिंदी मोड)$/u, "language-hi"],
  [/^(?:(?:speak|reply|answer|talk) in english|english (?:mein|me) bolo|english mode)$/i, "language-en"],
  [/^(?:अंग्रेज़ी में बोलो|अंग्रेजी में जवाब दो|अंग्रेज़ी मोड)$/u, "language-en"],
  [/^(?:(?:speak|reply|answer|talk) in hinglish|hinglish (?:mein|me) bolo)$/i, "language-hinglish"],
  [/^(?:हिंग्लिश में बोलो|हिंग्लिश मोड)$/u, "language-hinglish"],
  [/^(?:(?:speak|reply|answer|talk) automatically|auto language|auto mode)$/i, "language-auto"],
  [/^(?:ऑटो भाषा|ऑटो मोड)$/u, "language-auto"],
  [/^(?:hands[- ]?free|wake word|wake phrase) (?:on|enable|chalu karo)$/i, "hands-free-on"],
  [/^(?:हैंड्स[- ]?फ्री|वेक वर्ड) (?:चालू करो|ऑन करो)$/u, "hands-free-on"],
  [/^(?:hands[- ]?free|wake word|wake phrase) (?:off|disable|band karo)$/i, "hands-free-off"],
  [/^(?:हैंड्स[- ]?फ्री|वेक वर्ड) (?:बंद करो|ऑफ करो)$/u, "hands-free-off"],
  [/^(?:(?:review|confirm|preview) (?:voice(?: commands?)?|transcript|commands?) (?:on|enable)|preview on)$/i, "preview-on"],
  [/^(?:(?:review|confirm|preview) (?:voice(?: commands?)?|transcript|commands?) (?:off|disable)|preview off)$/i, "preview-off"],
  [/^(?:barge[- ]?in) (?:on|enable)$/i, "barge-in-on"],
  [/^(?:barge[- ]?in) (?:off|disable)$/i, "barge-in-off"]
];

export function parseVoiceControl(text) {
  const value = String(text ?? "").trim().replace(/[.?!]+$/u, "").replace(/\s+/g, " ");
  if (!value) return null;
  for (const [pattern, action] of RULES) if (pattern.test(value)) return action;
  return null;
}

export function isVoiceControl(text) {
  return Boolean(parseVoiceControl(text));
}

/**
 * Normalize text so punctuation, casing and spacing do not hide a self-echo.
 */
export function normalizeEchoText(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Detect a transcript that repeats a chunk the assistant just spoke. This
 * closes the gap after speech ends, when barge-in gating no longer sees
 * `speaking === true` but the recognizer can still return the tail of the TTS
 * output through the microphone.
 */
export function isLikelyEcho(transcript, spoken = [], now = Date.now(), windowMs = 15000) {
  const value = normalizeEchoText(transcript);
  if (!value) return false;
  return spoken.some(entry => {
    const text = typeof entry === "string" ? entry : entry?.text;
    const at = typeof entry === "string" ? now : Number(entry?.at ?? now);
    if (now - at > windowMs) return false;
    const normalizedSpoken = normalizeEchoText(text);
    if (!normalizedSpoken) return false;
    if (normalizedSpoken === value) return true;
    // Catch tail echoes when the recognizer clips the first word of a longer spoken reply.
    return value.length >= 12 && normalizedSpoken.endsWith(value);
  });
}

/**
 * Decide whether a transcript should be handled while the assistant is speaking.
 * With barge-in off, speech output is never interrupted by microphone input.
 * With barge-in on, only explicit voice controls (or a wake-phrase command)
 * are accepted, which prevents the microphone from re-running the assistant's
 * own spoken reply as a command.
 */
export function canInterruptWhileSpeaking({ speaking, bargeIn, action, wakePhraseEnabled, command }) {
  if (!speaking) return true;
  if (!bargeIn) return false;
  if (action) return true;
  return Boolean(wakePhraseEnabled && command);
}
