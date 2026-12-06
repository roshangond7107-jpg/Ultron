const DEFINITION_MATCH = /^([\p{L}\p{N}][\p{L}\p{N}\s-]{1,50}?)\s+(?:is|are|was|were|means|refers to|is called|is known as|denotes|involves|describes)\s+(.+)/iu;

function normalizeSpaces(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function formatUnitLabel(pages, fileType = "pdf") {
  if (!Array.isArray(pages) || !pages.length) return "";
  const clean = [...new Set(pages.map(Number).filter(n => Number.isSafeInteger(n) && n > 0))].sort((a, b) => a - b);
  if (!clean.length) return "";
  const unit = fileType === "pptx" ? "slide" : ["docx", "txt", "md"].includes(fileType) ? "section" : "p.";
  if (clean.length === 1) return `${unit} ${clean[0]}`;
  const plural = fileType === "pptx" ? "slides" : ["docx", "txt", "md"].includes(fileType) ? "sections" : "pp.";
  const contiguous = clean.every((page, idx) => idx === 0 || page === clean[idx - 1] + 1);
  return contiguous ? `${plural} ${clean[0]}-${clean[clean.length - 1]}` : `${plural} ${clean.join(", ")}`;
}

function findSelectionPages(selection, chunks) {
  if (!Array.isArray(chunks) || !chunks.length) return [];
  const needle = normalizeSpaces(selection).toLowerCase();
  const sample = needle.slice(0, 120);
  const pages = [];
  for (const chunk of chunks) {
    const chunkText = normalizeSpaces(chunk?.text).toLowerCase();
    if (!chunkText) continue;
    if (chunkText.includes(sample) || needle.includes(chunkText.slice(0, 120))) {
      if (Array.isArray(chunk.pageNumbers)) pages.push(...chunk.pageNumbers);
      else if (Number.isSafeInteger(Number(chunk.pageStart))) pages.push(Number(chunk.pageStart));
    }
  }
  return [...new Set(pages.map(Number).filter(n => Number.isSafeInteger(n) && n > 0))].sort((a, b) => a - b);
}

/**
 * Create a Study Hub flashcard from a selected document passage, preserving
 * document name and verified page/slide/section provenance when available.
 */
export function buildFlashcardFromSelection({
  selection,
  chunks = [],
  documentName = "",
  fileType = "pdf",
  topic = ""
} = {}) {
  const cleanSelection = normalizeSpaces(selection);
  if (cleanSelection.length < 15) {
    throw new TypeError("Select at least 15 characters to create a flashcard.");
  }

  const cleanDoc = normalizeSpaces(documentName).slice(0, 80);
  const pages = findSelectionPages(cleanSelection, chunks);
  const pageLabel = formatUnitLabel(pages, fileType);
  const provenance = [cleanDoc, pageLabel].filter(Boolean).join(" · ");
  const provenanceTag = provenance ? ` [${provenance}]` : "";

  const def = cleanSelection.match(DEFINITION_MATCH);
  let prompt;
  if (def && def[1].trim().length >= 2) {
    prompt = `Define: ${def[1].trim()}`;
  } else {
    const snippet = cleanSelection.slice(0, 80).replace(/[,:;.\s]+$/, "");
    prompt = `Key point (${snippet}${cleanSelection.length > 80 ? "…" : ""})`;
  }

  const front = `${prompt}${provenanceTag}`.slice(0, 220);
  const maxBody = Math.max(80, 480 - provenanceTag.length);
  const backBody = cleanSelection.length > maxBody ? cleanSelection.slice(0, maxBody - 1).trimEnd() + "…" : cleanSelection;
  const back = `${backBody}${provenanceTag}`;
  const resolvedTopic = normalizeSpaces(topic).slice(0, 60) || cleanDoc || "Document Study";

  return Object.freeze({
    front,
    back,
    topic: resolvedTopic,
    documentName: cleanDoc,
    pageLabel
  });
}
