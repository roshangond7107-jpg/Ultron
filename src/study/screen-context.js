/**
 * Local screen-context summarization and mandatory disclosure gate for optional online vision.
 */

export function buildScreenContextSummary({ window = null, visibleText = [], ocrText = "", source = "local-windows" } = {}) {
  const title = typeof window?.title === "string" ? window.title.trim().slice(0, 160) : "";
  const processName = typeof window?.processName === "string" ? window.processName.trim().slice(0, 80) : "";
  const elements = Array.isArray(visibleText)
    ? visibleText.map(item => String(item?.text || "").trim()).filter(Boolean).slice(0, 25)
    : [];
  const cleanOcr = typeof ocrText === "string" ? ocrText.trim().slice(0, 4000) : "";

  const headline = title
    ? `${processName ? `${processName}: ` : ""}${title}`
    : (processName || "Active window");

  return Object.freeze({
    localOnly: true,
    source: String(source || "local-windows"),
    headline,
    uiLabels: Object.freeze(elements),
    ocrText: cleanOcr,
    ocrCharacters: cleanOcr.length,
    hasTextContext: elements.length > 0 || cleanOcr.length > 0
  });
}

export function buildOnlineVisionDisclosure({
  providerId,
  model,
  imageBytes = 0,
  width = null,
  height = null,
  windowTitle = "",
  includeOcrText = false,
  ocrCharacters = 0,
  confirmed = false
} = {}) {
  const provider = typeof providerId === "string" ? providerId.trim() : "";
  const modelName = typeof model === "string" ? model.trim() : "";
  if (!provider || !modelName) {
    throw new TypeError("Provider ID and exact model are required before preparing an optional online vision request.");
  }
  const bytes = Number(imageBytes);
  if (!Number.isFinite(bytes) || bytes < 0 || bytes > 20 * 1024 * 1024) {
    throw new RangeError("Image size must be between 0 and 20 MB.");
  }

  const leavesLaptop = [];
  if (bytes > 0) {
    const dims = Number.isFinite(width) && Number.isFinite(height) ? ` (${width}x${height})` : "";
    leavesLaptop.push(`Screen/image payload (~${Math.ceil(bytes / 1024)} KB${dims})`);
  }
  if (windowTitle) leavesLaptop.push(`Active window title: "${String(windowTitle).slice(0, 80)}"`);
  if (includeOcrText && ocrCharacters > 0) leavesLaptop.push(`${ocrCharacters} characters of extracted OCR text`);

  return Object.freeze({
    allowed: confirmed === true,
    requiresExplicitConfirmation: true,
    providerId: provider,
    model: modelName,
    leavesLaptop: Object.freeze(leavesLaptop),
    summary: leavesLaptop.length
      ? `Sending to ${provider} (${modelName}): ${leavesLaptop.join("; ")}. Approve before upload.`
      : `Preparing request for ${provider} (${modelName}). Explicit approval is required before uploading screen data.`
  });
}
