const noop = () => {};
const yieldToBrowser = () => new Promise(resolve => setTimeout(resolve, 0));

export async function extractPdfTextInChunks(document, {
  batchSize = 3,
  maxPages = 300,
  maxTextChars = 5 * 1024 * 1024,
  shouldCancel = () => false,
  onProgress = noop,
  yieldControl = yieldToBrowser
} = {}) {
  const totalPages = Number(document?.numPages);
  if (!Number.isSafeInteger(totalPages) || totalPages < 1) {
    throw new TypeError("PDF has no readable pages.");
  }
  const size = Math.max(1, Math.min(10, Math.floor(Number(batchSize) || 3)));
  const pageLimit = Math.max(1, Math.min(totalPages, Math.floor(Number(maxPages) || 300)));
  const textLimit = Math.max(0, Math.floor(Number(maxTextChars) || 0));
  const chunks = [];
  let pagesExtracted = 0;
  let textChars = 0;
  let cancelled = false;
  let textLimitReached = false;

  for (let start = 1; start <= pageLimit; start += size) {
    if (shouldCancel()) { cancelled = true; break; }
    const end = Math.min(pageLimit, start + size - 1);
    for (let pageNumber = start; pageNumber <= end; pageNumber += 1) {
      if (shouldCancel()) { cancelled = true; break; }
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      const pageText = (content.items || []).map(item => typeof item.str === "string" ? item.str : "").join(" ");
      const remaining = Math.max(0, textLimit - textChars);
      const bounded = pageText.slice(0, remaining);
      chunks.push("--- PAGE " + pageNumber + " ---\n" + bounded);
      textChars += bounded.length;
      pagesExtracted += 1;
      if (bounded.length < pageText.length) { textLimitReached = true; break; }
    }
    onProgress({
      pagesExtracted,
      totalPages,
      percent: Math.round(pagesExtracted / totalPages * 100),
      cancelled
    });
    if (cancelled || textLimitReached) break;
    if (end < pageLimit) await yieldControl();
  }

  return {
    text: chunks.join("\n\n").trim(),
    pagesExtracted,
    totalPages,
    cancelled,
    textLimitReached,
    pageLimitReached: pageLimit < totalPages
  };
}
