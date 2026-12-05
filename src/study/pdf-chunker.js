function bounded(value, fallback, minimum, maximum) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(minimum, Math.min(maximum, Math.floor(number)));
}

export function chunkPdfPages(pages, {
  documentId,
  maxChars = 1200,
  overlap = 150
} = {}) {
  if (!Array.isArray(pages)) throw new TypeError("PDF pages must be an array.");
  if (typeof documentId !== "string" || !/^[a-z0-9][a-z0-9-]{0,79}$/i.test(documentId)) {
    throw new TypeError("A valid document id is required.");
  }
  const limit = bounded(maxChars, 1200, 200, 4000);
  const shared = bounded(overlap, 150, 0, Math.floor(limit / 2));
  const chunks = [];
  const seenPages = new Set();

  for (const page of pages) {
    const pageNumber = Number(page?.pageNumber);
    const source = typeof page?.text === "string" ? page.text.trim() : "";
    if (!Number.isSafeInteger(pageNumber) || pageNumber < 1 || !source || seenPages.has(pageNumber)) continue;
    seenPages.add(pageNumber);
    let start = 0;
    while (start < source.length) {
      let end = Math.min(source.length, start + limit);
      if (end < source.length) {
        const boundary = source.lastIndexOf(" ", end);
        if (boundary > start + Math.floor(limit * 0.6)) end = boundary;
      }
      const text = source.slice(start, end).trim();
      if (text) {
        const index = chunks.length;
        chunks.push({
          id: documentId + "-chunk-" + index,
          documentId,
          chunkIndex: index,
          text,
          pageStart: pageNumber,
          pageEnd: pageNumber,
          pageNumbers: [pageNumber],
          charStart: start,
          charEnd: end
        });
      }
      if (end >= source.length) break;
      start = Math.max(start + 1, end - shared);
    }
  }
  return chunks;
}
