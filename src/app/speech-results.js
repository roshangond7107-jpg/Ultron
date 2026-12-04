/**
 * Return a complete transcript only when every supplied result is final.
 * Useful for a single recognition batch and kept pure for focused tests.
 */
export function finalSpeechTranscript(results) {
  const entries = Array.from(results || []);
  if (!entries.length || entries.some(entry => entry?.isFinal !== true)) return "";
  return entries
    .map(entry => entry?.[0]?.transcript || "")
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Accumulate only newly finalized browser results. Web Speech can emit several
 * onresult events during one listening session; consuming the full result list
 * on every event would replay earlier commands.
 */
export function createSpeechTranscriptAccumulator() {
  let consumed = 0;
  return Object.freeze({
    push(results) {
      const entries = Array.from(results || []);
      if (entries.length < consumed) consumed = 0;
      const pending = entries.slice(consumed);
      if (!pending.length || pending.some(entry => entry?.isFinal !== true)) return "";
      const transcript = pending
        .map(entry => entry?.[0]?.transcript || "")
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      consumed = entries.length;
      return transcript;
    },
    reset() { consumed = 0; }
  });
}
