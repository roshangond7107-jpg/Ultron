const STORAGE_KEY = "oracle_display_preferences";
const THEMES = new Set(["classic", "blue", "high-contrast"]);
const FONT_SIZES = new Set(["small", "normal", "large"]);
const DEFAULTS = Object.freeze({ theme: "classic", fontSize: "normal" });

export function normalizeDisplayPreferences(value) {
  return {
    theme: THEMES.has(value?.theme) ? value.theme : DEFAULTS.theme,
    fontSize: FONT_SIZES.has(value?.fontSize) ? value.fontSize : DEFAULTS.fontSize
  };
}

export function createDisplayPreferences({
  getStorage = () => globalThis.localStorage,
  documentRef = globalThis.document,
  themeControl = null,
  fontControl = null
} = {}) {
  let prefs = { ...DEFAULTS };
  try {
    const parsed = JSON.parse(getStorage()?.getItem(STORAGE_KEY) || "{}");
    prefs = normalizeDisplayPreferences(parsed);
  } catch {}
  const persist = () => {
    try { getStorage()?.setItem(STORAGE_KEY, JSON.stringify(prefs)); } catch {}
  };
  const apply = () => {
    if (documentRef?.documentElement) {
      documentRef.documentElement.dataset.uiTheme = prefs.theme;
      documentRef.documentElement.dataset.fontSize = prefs.fontSize;
    }
    if (themeControl) themeControl.value = prefs.theme;
    if (fontControl) fontControl.value = prefs.fontSize;
    return { ...prefs };
  };
  const update = patch => {
    prefs = normalizeDisplayPreferences({ ...prefs, ...patch });
    persist();
    return apply();
  };
  themeControl?.addEventListener("change", () => update({ theme: themeControl.value }));
  fontControl?.addEventListener("change", () => update({ fontSize: fontControl.value }));
  apply();
  return Object.freeze({ get: () => ({ ...prefs }), apply, update });
}
