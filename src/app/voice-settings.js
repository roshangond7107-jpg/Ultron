const STORAGE_KEY = "oracle_voice_settings";

export const DEFAULT_VOICE_SETTINGS = Object.freeze({
  muted: false,
  previewBeforeRun: false,
  handsFree: false,
  bargeIn: true
});

function bool(value, fallback) {
  return typeof value === "boolean" ? value : fallback;
}

export function normalizeVoiceSettings(value) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  return {
    muted: bool(source.muted, DEFAULT_VOICE_SETTINGS.muted),
    previewBeforeRun: bool(source.previewBeforeRun, DEFAULT_VOICE_SETTINGS.previewBeforeRun),
    handsFree: bool(source.handsFree, DEFAULT_VOICE_SETTINGS.handsFree),
    bargeIn: bool(source.bargeIn, DEFAULT_VOICE_SETTINGS.bargeIn)
  };
}

export function readVoiceSettings(storage = globalThis.localStorage) {
  try {
    return normalizeVoiceSettings(JSON.parse(storage?.getItem(STORAGE_KEY) || "{}"));
  } catch {
    return { ...DEFAULT_VOICE_SETTINGS };
  }
}

export function writeVoiceSettings(patch, storage = globalThis.localStorage) {
  const next = normalizeVoiceSettings({ ...readVoiceSettings(storage), ...patch });
  try { storage?.setItem(STORAGE_KEY, JSON.stringify(next)); } catch {}
  return next;
}
