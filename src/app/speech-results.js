/**
 * Return a command only when the browser has finalized every speech segment.
 * Interim recognition results frequently omit trailing words or numbers.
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
