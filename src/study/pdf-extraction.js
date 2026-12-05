const noop = () => {};
const yieldToBrowser = () => new Promise(resolve => setTimeout(resolve, 0));

function boundedInteger(value, fallback, minimum, maximum) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(minimum, Math.min(maximum, Math.floor(numeric)));
}

export async function extractPdfTextInChunks(document, {
  batchSize = 3,
  maxPages = 300,
  maxTextChars = 5 * 1024 * 1024,
  onProgress = noop,
  shouldCancel = () => false,
  yieldControl = yieldToBrowser
} = {}) {
  const totalPages = Number(document?.numPages);
  if (!Number.isSafeInteger(totalPages) || totalPages < 1 || typeof document?.getPage !== "function") {
    throw new TypeError("PDF has no readable pages.");
  }
  if (typeof onProgress !== "function" || typeof shouldCancel !== "function" || typeof yieldControl !== "function") {
    throw new TypeError("PDF extraction callbacks must be functions.");
  }

  const size = boundedInteger(batchSize, 3, 1, 10);
  const pageLimit = boundedInteger(maxPages, 300, 1, 1000);
  const textLimit = boundedInteger(maxTextChars, 5 * 1024 * 1024, 1, 20 * 1024 * 1024);
  const pagesToProcess = Math.min(totalPages, pageLimit);
  const chunks = [];
  const pages = [];
  let pagesExtracted = 0;
  let textChars = 0;
  let cancelled = false;
  let truncated = false;

  const isCancelled = () => {
    try { return Boolean(shouldCancel()); }
    catch { return true; }
  };
  const reportProgress = () => {
    try {
      onProgress({
        pagesExtracted,
        totalPages,
        percent: Math.round(pagesExtracted / totalPages * 100),
        cancelled,
        truncated
      });
    } catch { /* UI progress must not interrupt extraction. */ }
  };

  for (let start = 1; start <= pagesToProcess; start += size) {
    if (isCancelled()) {
      cancelled = true;
      reportProgress();
      break;
    }
    const end = Math.min(pagesToProcess, start + size - 1);
    for (let pageNumber = start; pageNumber <= end; pageNumber += 1) {
      if (isCancelled()) {
        cancelled = true;
        break;
      }
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      const pageText = (Array.isArray(content?.items) ? content.items : [])
        .map(item => typeof item?.str === "string" ? item.str : "")
        .join(" ");
      const remaining = textLimit - textChars;
      const boundedText = pageText.slice(0, Math.max(0, remaining));
      chunks.push("\n[Page " + pageNumber + "]\n" + boundedText);
      pages.push({ pageNumber, text: boundedText });
      textChars += boundedText.length;
      pagesExtracted += 1;
      if (boundedText.length < pageText.length) {
        truncated = true;
        break;
      }
    }
    reportProgress();
    if (cancelled || truncated) break;
    if (end < pagesToProcess) await yieldControl();
  }

  return {
    text: chunks.join(""),
    pages: Object.freeze(pages.map(page => Object.freeze(page))),
    pagesExtracted,
    totalPages,
    textChars,
    cancelled,
    truncated,
    pageLimitReached: totalPages > pagesToProcess
  };
}
