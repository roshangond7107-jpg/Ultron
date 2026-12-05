export function normalizeVoiceTranscript(value) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, 4000);
}
