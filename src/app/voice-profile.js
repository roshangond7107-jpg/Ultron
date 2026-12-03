const STORAGE_KEY = "oracle_voice_profiles";
const LEGACY_LANGUAGE_KEY = "oracle_voice_language";
const MODES = ["ORACLE", "ULTRON"];
const DEFAULT_PROFILE = Object.freeze({ language: "en-IN", rate: 1, voiceURI: "" });
const VALID_LANGUAGES = new Set(["en-IN", "hi-IN"]);
const VALID_RATES = new Set([0.85, 1, 1.15]);

export function normalizeVoiceProfile(value) {
  const language = VALID_LANGUAGES.has(value?.language) ? value.language : DEFAULT_PROFILE.language;
  const rate = Number(value?.rate);
  const voiceURI = typeof value?.voiceURI === "string" && value.voiceURI.length <= 256 ? value.voiceURI : "";
  return { language, rate: VALID_RATES.has(rate) ? rate : DEFAULT_PROFILE.rate, voiceURI };
}

export function createVoiceProfileManager({
  getMode = () => "ORACLE",
  getStorage = () => globalThis.localStorage,
  languageControl = null,
  rateControl = null,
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
      if (VALID_LANGUAGES.has(legacy)) legacyLanguage = legacy;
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
  const apply = mode => {
    const active = currentMode(mode ?? getMode());
    const profile = getProfile(active);
    if (languageControl) languageControl.value = profile.language;
    if (rateControl) rateControl.value = String(profile.rate);
    if (voiceControl) voiceControl.value = profile.voiceURI;
    if (statusControl) statusControl.textContent = `Voice profile: ${active} · ${profile.language === "hi-IN" ? "Hindi" : "English"} · ${profile.rate}×`;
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
    voiceURI: voiceControl?.value || ""
  });

  languageControl?.addEventListener("change", updateFromControls);
  rateControl?.addEventListener("change", updateFromControls);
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
