function safeName(value) {
  return String(value ?? "")
    .replace(/[\\u0000-\\u001f\\u007f\\[\\]\\r\\n]/g, " ")
    .replace(/\\s+/g, " ")
    .trim()
    .slice(0, 120);
}

function pageNumbers(chunk) {
  const source = Array.isArray(chunk?.pageNumbers)
    ? chunk.pageNumbers
    : [chunk?.pageStart, chunk?.pageEnd].filter(Number.isFinite);
  return [...new Set(source.map(Number).filter(value => Number.isSafeInteger(value) && value > 0))]
    .sort((a, b) => a - b);
}

function pageLabel(pages) {
  if (pages.length === 1) return "p. " + pages[0];
  const contiguous = pages.every((page, index) => index === 0 || page === pages[index - 1] + 1);
  return contiguous ? "pp. " + pages[0] + "–" + pages[pages.length - 1] : "pp. " + pages.join(", ");
}

export function createDocumentCitation(chunk, document) {
  const sourceId = typeof chunk?.documentId === "string" ? chunk.documentId.trim() : "";
  const documentId = typeof document?.id === "string" ? document.id.trim() : "";
  const sourceName = safeName(document?.name);
  const pages = pageNumbers(chunk);
  if (!sourceId || sourceId !== documentId || !sourceName || !pages.length) return null;
  const chunkIndex = Number.isSafeInteger(chunk.chunkIndex) && chunk.chunkIndex >= 0 ? chunk.chunkIndex : null;
  return Object.freeze({
    id: sourceId + ":" + pages.join(","),
    sourceId,
    sourceName,
    pages: Object.freeze(pages),
    chunkIndices: Object.freeze(chunkIndex === null ? [] : [chunkIndex]),
    label: "[" + sourceName + ", " + pageLabel(pages) + "]"
  });
}

export function formatDocumentCitations(chunks, documents) {
  if (!Array.isArray(chunks)) throw new TypeError("Document chunks must be an array.");
  const lookup = documents instanceof Map ? documents : new Map(Object.entries(documents || {}));
  const citations = new Map();
  for (const chunk of chunks) {
    const sourceId = typeof chunk?.documentId === "string" ? chunk.documentId : "";
    const document = lookup.get(sourceId);
    const citation = createDocumentCitation(chunk, document);
    if (!citation) continue;
    const existing = citations.get(citation.id);
    if (!existing) {
      citations.set(citation.id, citation);
      continue;
    }
    const indices = [...new Set([...existing.chunkIndices, ...citation.chunkIndices])].sort((a, b) => a - b);
    citations.set(citation.id, Object.freeze({ ...existing, chunkIndices: Object.freeze(indices) }));
  }
  return Object.freeze([...citations.values()]);
}

export function appendDocumentCitations(answer, citations) {
  if (!Array.isArray(citations)) throw new TypeError("Citations must be an array.");
  const text = String(answer ?? "").trim();
  const labels = [...new Set(citations
    .filter(item => item && typeof item.sourceId === "string" &&
      Array.isArray(item.pages) && item.pages.length > 0 &&
      typeof item.label === "string" && item.label.startsWith("[") && item.label.endsWith("]"))
    .map(item => item.label))];
  return Object.freeze({
    text: text ? text + (labels.length ? " " + labels.join(" ") : "") : labels.join(" "),
    citations: Object.freeze(citations.filter(item => item && typeof item.sourceId === "string"))
  });
}
