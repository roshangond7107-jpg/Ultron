const STORAGE_KEY = "oracle_voice_profiles";
const LEGACY_LANGUAGE_KEY = "oracle_voice_language";
const MODES = ["ORACLE", "ULTRON"];
const DEFAULT_PROFILE = Object.freeze({ language: "auto", rate: 1, pitch: 1, volume: 1, voiceURI: "" });
const VALID_LANGUAGES = new Set(["auto", "en-IN", "hi-IN"]);
const VALID_RATES = new Set([0.85, 1, 1.15]);

function clamp(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number * 10) / 10));
}

export function normalizeVoiceProfile(value) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const language = VALID_LANGUAGES.has(source.language) ? source.language : DEFAULT_PROFILE.language;
  const rate = Number(source.rate);
  const voiceURI = typeof source.voiceURI === "string" && source.voiceURI.length <= 256 ? source.voiceURI : "";
  return {
    language,
    rate: VALID_RATES.has(rate) ? rate : DEFAULT_PROFILE.rate,
    pitch: clamp(source.pitch, 0.5, 1.5, DEFAULT_PROFILE.pitch),
    volume: clamp(source.volume, 0, 1, DEFAULT_PROFILE.volume),
    voiceURI
  };
}

export function voiceLanguageLabel(language) {
  if (language === "hi-IN") return "Hindi";
  if (language === "en-IN") return "English";
  return "Auto (Hindi + English)";
}

export function createVoiceProfileManager({
  getMode = () => "ORACLE",
  getStorage = () => globalThis.localStorage,
  languageControl = null,
  rateControl = null,
  pitchControl = null,
  volumeControl = null,
  voiceControl = null,
  statusControl = null
} = {}) {
  const storage = () => {
    try { return getStorage(); } catch { return null; }
  };
  const load = () => {
    const target = storage();
    if (!target) return {};
    try {
      const parsed = JSON.parse(target.getItem(STORAGE_KEY) || "{}");
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch { return {}; }
  };
  let profiles = load();
  if (!profiles.ORACLE) {
    let legacyLanguage = DEFAULT_PROFILE.language;
    try {
      const legacy = storage()?.getItem(LEGACY_LANGUAGE_KEY);
      if (legacy === "hi-IN" || legacy === "en-IN") legacyLanguage = legacy;
    } catch {}
    profiles.ORACLE = { ...DEFAULT_PROFILE, language: legacyLanguage };
  }
  if (!profiles.ULTRON) profiles.ULTRON = { ...DEFAULT_PROFILE };
  profiles = Object.fromEntries(MODES.map(mode => [mode, normalizeVoiceProfile(profiles[mode])]));

  const currentMode = mode => MODES.includes(String(mode).toUpperCase()) ? String(mode).toUpperCase() : "ORACLE";
  const persist = () => {
    try { storage()?.setItem(STORAGE_KEY, JSON.stringify(profiles)); } catch {}
  };
  const getProfile = mode => ({ ...profiles[currentMode(mode)] });
  const renderStatus = (active, profile) => {
    if (statusControl) statusControl.textContent = `Voice profile: ${active} · ${voiceLanguageLabel(profile.language)} · ${profile.rate}×`;
  };
  const apply = mode => {
    const active = currentMode(mode ?? getMode());
    const profile = getProfile(active);
    if (languageControl) languageControl.value = profile.language;
    if (rateControl) rateControl.value = String(profile.rate);
    if (pitchControl) pitchControl.value = String(profile.pitch);
    if (volumeControl) volumeControl.value = String(profile.volume);
    if (voiceControl) voiceControl.value = profile.voiceURI;
    renderStatus(active, profile);
    return profile;
  };
  const setProfile = (mode, next) => {
    const active = currentMode(mode);
    profiles[active] = normalizeVoiceProfile({ ...profiles[active], ...next });
    persist();
    if (active === currentMode(getMode())) apply(active);
    return getProfile(active);
  };
  const updateFromControls = () => setProfile(getMode(), {
    language: languageControl?.value,
    rate: Number(rateControl?.value),
    pitch: Number(pitchControl?.value),
    volume: Number(volumeControl?.value),
    voiceURI: voiceControl?.value || ""
  });

  languageControl?.addEventListener("change", updateFromControls);
  rateControl?.addEventListener("change", updateFromControls);
  pitchControl?.addEventListener("input", updateFromControls);
  volumeControl?.addEventListener("input", updateFromControls);
  voiceControl?.addEventListener("change", updateFromControls);
  persist();

  return Object.freeze({
    get: () => getProfile(getMode()),
    getProfile,
    setProfile,
    apply,
    refresh: () => { profiles = load(); apply(getMode()); }
  });
}
