const DEFAULT_MAX_CHARS = 1200;
const MAX_CHARS = 4000;

export function chunkPdfPages(pages, { documentId, maxChars = DEFAULT_MAX_CHARS } = {}) {
  if (!Array.isArray(pages)) throw new TypeError("PDF pages must be an array.");
  if (typeof documentId !== "string" || !/^[a-z0-9][a-z0-9-]{0,79}$/i.test(documentId)) {
    throw new TypeError("A valid document id is required.");
  }
  const numericLimit = Number(maxChars);
  const limit = Number.isFinite(numericLimit)
    ? Math.max(200, Math.min(MAX_CHARS, Math.floor(numericLimit)))
    : DEFAULT_MAX_CHARS;
  const chunks = [];
  const seenPages = new Set();

  for (const page of pages) {
    const pageNumber = Number(page?.pageNumber);
    const source = typeof page?.text === "string" ? page.text : "";
    if (!Number.isSafeInteger(pageNumber) || pageNumber < 1 || seenPages.has(pageNumber)) {
      throw new TypeError("Each PDF page must have a unique positive page number.");
    }
    seenPages.add(pageNumber);
    if (!source.trim()) continue;

    let start = 0;
    while (start < source.length) {
      let end = Math.min(source.length, start + limit);
      if (end < source.length) {
        const boundary = source.lastIndexOf(" ", end - 1);
        if (boundary > start + Math.floor(limit * 0.6)) end = boundary + 1;
      }
      if (end <= start) end = Math.min(source.length, start + limit);
      const text = source.slice(start, end);
      if (text) {
        chunks.push(Object.freeze({
          id: documentId + "-chunk-" + chunks.length,
          documentId,
          chunkIndex: chunks.length,
          text,
          pageStart: pageNumber,
          pageEnd: pageNumber,
          pageNumbers: Object.freeze([pageNumber]),
          charStart: start,
          charEnd: end
        }));
      }
      start = end;
    }
  }
  return Object.freeze(chunks);
}
