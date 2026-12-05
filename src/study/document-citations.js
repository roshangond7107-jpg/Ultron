function safeName(value) {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f\[\]\\/]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

function pageList(chunk) {
  let values;
  if (Array.isArray(chunk?.pageNumbers)) {
    values = chunk.pageNumbers;
  } else {
    const start = Number(chunk?.pageStart);
    const end = Number(chunk?.pageEnd ?? start);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 1 || end < start || end - start > 299) {
      return [];
    }
    values = Array.from({ length: end - start + 1 }, (_, index) => start + index);
  }
  const pages = [...new Set(values.map(Number).filter(number => Number.isSafeInteger(number) && number > 0))]
    .sort((a, b) => a - b);
  return pages.length <= 300 ? pages : [];
}

function pageLabel(pages, fileType = "pdf") {
  const unit = fileType === "pptx" ? "slide" : ["docx", "txt", "md"].includes(fileType) ? "section" : "p.";
  const plural = fileType === "pptx" ? "slides" : ["docx", "txt", "md"].includes(fileType) ? "sections" : "pp.";
  if (pages.length === 1) return unit === "p." ? "p. " + pages[0] : unit + " " + pages[0];
  const contiguous = pages.every((page, index) => index === 0 || page === pages[index - 1] + 1);
  return contiguous
    ? plural + " " + pages[0] + "–" + pages[pages.length - 1]
    : plural + " " + pages.join(", ");
}

export function createDocumentCitation(chunk, document) {
  const sourceId = String(chunk?.documentId ?? "").trim();
  const documentId = String(document?.id ?? "").trim();
  const sourceName = safeName(document?.name);
  const pages = pageList(chunk);
  if (!sourceId || !documentId || sourceId !== documentId || !sourceName || !pages.length) return null;
  const chunkIndex = Number.isSafeInteger(chunk.chunkIndex) && chunk.chunkIndex >= 0 ? chunk.chunkIndex : null;
  return Object.freeze({
    id: sourceId + ":" + pages.join(",") + ":" + (chunkIndex ?? "na"),
    sourceId,
    sourceName,
    fileType: ["docx", "pptx", "txt", "md"].includes(document?.fileType) ? document.fileType : "pdf",
    pages: Object.freeze(pages),
    chunkIndex,
    label: "[" + sourceName + ", " + pageLabel(pages, document?.fileType) + "]"
  });
}

function documentLookup(documents) {
  if (documents instanceof Map) return documents;
  if (Array.isArray(documents)) return new Map(documents.filter(item => item?.id).map(item => [item.id, item]));
  return new Map(Object.entries(documents || {}));
}

export function formatDocumentCitations(chunks, documents) {
  if (!Array.isArray(chunks)) throw new TypeError("Document chunks must be an array.");
  const lookup = documentLookup(documents);
  const seen = new Set();
  const result = [];
  for (const chunk of chunks) {
    const document = lookup.get(chunk?.documentId);
    const citation = createDocumentCitation(chunk, document);
    const pageReference = citation ? citation.sourceId + ":" + citation.pages.join(",") : "";
    if (citation && !seen.has(pageReference)) {
      seen.add(pageReference);
      result.push(citation);
    }
  }
  return Object.freeze(result);
}

export function appendDocumentCitations(answer, citations) {
  if (!Array.isArray(citations)) throw new TypeError("Citations must be an array.");
  const safe = [];
  const seen = new Set();
  for (const citation of citations) {
    const normalized = createDocumentCitation({
      documentId: citation?.sourceId,
      pageNumbers: citation?.pages,
      chunkIndex: citation?.chunkIndex
    }, {
      id: citation?.sourceId,
      name: citation?.sourceName,
      fileType: citation?.fileType
    });
    const pageReference = normalized ? normalized.sourceId + ":" + normalized.pages.join(",") : "";
    if (normalized && !seen.has(pageReference)) {
      seen.add(pageReference);
      safe.push(normalized);
    }
  }
  const text = String(answer ?? "").trim();
  const labels = safe.map(citation => citation.label);
  return Object.freeze({
    text: text ? text + (labels.length ? " " + labels.join(" ") : "") : labels.join(" "),
    citations: Object.freeze(safe)
  });
}
