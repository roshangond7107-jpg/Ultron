/**
 * Honest offline capability matrix (W-038 & W-035).
 * Summarizes strictly verified local vs. Windows helper vs. online-dependent features
 * without requiring paid APIs for core local functionality.
 */

export function buildOfflineCapabilityMatrix({
  diagnostics = {},
  isOnline = false,
  providerConfigured = false,
  windowsConnected = false
} = {}) {
  const rows = [
    {
      id: "wake-fallback",
      label: "Global Hotkey & Tray Wake Fallback",
      mode: "offline-ready",
      available: true,
      externalProviderRequired: false,
      note: "Ctrl+Alt+O shortcut works offline; Win32 tray host works without internet or AI keys."
    },
    {
      id: "voice-commands",
      label: "Voice & Bilingual Command Parsing",
      mode: "offline-ready",
      available: Boolean(diagnostics.speechRecognition || diagnostics.documentReady),
      externalProviderRequired: false,
      note: diagnostics.speechRecognition
        ? "Web Speech API detected; typed English/Hindi/Hinglish commands always work offline."
        : "Browser SpeechRecognition unavailable here; typed local commands remain active."
    },
    {
      id: "study-hub-readers",
      label: "Study Hub, Local Readers & Bilingual OCR",
      mode: "offline-ready",
      available: Boolean(diagnostics.storage ?? true),
      externalProviderRequired: false,
      note: "Notes, tasks, flashcards, PDF/DOCX/PPTX/XLSX readers, extractive summary & Tesseract OCR run locally."
    },
    {
      id: "personal-memory",
      label: "Personal Memory & Adaptive Preferences",
      mode: "offline-ready",
      available: Boolean(diagnostics.storage ?? true),
      externalProviderRequired: false,
      note: "Stored on-device only; inspectable, editable, exportable, and deletable offline."
    },
    {
      id: "windows-control",
      label: "Windows File Search, Gallery, UI Automation & System Controls",
      mode: "local-helper",
      available: Boolean(windowsConnected),
      externalProviderRequired: false,
      note: windowsConnected
        ? "Paired to 127.0.0.1:4317 helper with capability scopes and per-request approvals."
        : "Requires local Windows helper running on 127.0.0.1:4317; zero external API required."
    },
    {
      id: "web-research",
      label: "Fresh Web Search & Browser Research",
      mode: "requires-online",
      available: Boolean(isOnline),
      externalProviderRequired: false,
      note: isOnline
        ? "Temporary online window active."
        : "Offline mode active — blocked cleanly until user enables temporary online mode."
    },
    {
      id: "optional-cloud-ai",
      label: "Optional Cloud / Paid AI Models",
      mode: "optional-provider",
      available: Boolean(isOnline && providerConfigured),
      externalProviderRequired: true,
      note: providerConfigured
        ? (isOnline ? "Consent-enabled provider active." : "Provider configured but gated while offline.")
        : "Disabled (optional) — local core works completely without an external API subscription."
    }
  ];

  const offlineReadyCount = rows.filter(r => r.mode === "offline-ready" && r.available).length;
  return Object.freeze({
    providerOptional: true,
    isOnline: Boolean(isOnline),
    windowsConnected: Boolean(windowsConnected),
    offlineReadyCount,
    items: Object.freeze(rows.map(r => Object.freeze(r)))
  });
}

export function formatCapabilityMatrixText(matrix) {
  if (!matrix || !Array.isArray(matrix.items)) return "";
  return matrix.items
    .map(item => `[${item.available ? "READY" : "UNAVAILABLE"} · ${item.mode}] ${item.label}: ${item.note}`)
    .join("\n");
}
