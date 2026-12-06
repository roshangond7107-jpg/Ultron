const TOKEN_PATTERN = /[a-z0-9\u00c0-\u024f]+|[\u0900-\u097f]+/giu;

/**
 * Heuristic OCR quality summary using reported confidence, character count,
 * and word count. Leaves rating "Unrated" if no confidence value is reported;
 * never fabricates a score.
 */
export function summarizeOcrQuality({ text = "", confidence = null } = {}) {
  const cleanText = String(text ?? "").trim();
  const charCount = cleanText.length;
  const wordCount = (cleanText.match(TOKEN_PATTERN) || []).length;
  const numericConfidence = confidence === null || confidence === undefined || confidence === ""
    ? null
    : Number(confidence);
  const validConfidence = numericConfidence !== null && Number.isFinite(numericConfidence)
    ? Math.max(0, Math.min(100, Math.round(numericConfidence)))
    : null;

  let rating = "Unrated";
  if (validConfidence !== null) {
    if (validConfidence >= 80 && wordCount >= 3) rating = "High";
    else if (validConfidence >= 55 && charCount >= 10) rating = "Moderate";
    else rating = "Low";
  }

  const warnings = [];
  if (charCount === 0 || wordCount === 0) {
    warnings.push("No recognizable text was found. Try a clearer image or switch OCR language.");
  } else if (charCount < 15 || wordCount < 3) {
    warnings.push("Very short OCR text extracted; inspect carefully.");
  }
  if (validConfidence !== null && validConfidence < 60) {
    warnings.push("Low OCR confidence (" + validConfidence + "%); review text for recognition errors.");
  }

  return Object.freeze({
    rating,
    confidence: validConfidence,
    charCount,
    wordCount,
    warning: warnings.join(" ")
  });
}
