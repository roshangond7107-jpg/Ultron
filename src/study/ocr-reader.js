export const MAX_OCR_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_OCR_PDF_SCALE = 1.5;
export const MAX_OCR_PDF_PIXELS = 8_000_000;

const SUPPORTED_LANGUAGES = new Set(["eng", "hin", "eng+hin"]);
const SUPPORTED_IMAGE_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/bmp",
  "image/gif"
]);
const SUPPORTED_IMAGE_EXT = /\.(?:png|jpe?g|webp|bmp|gif)$/i;

let tesseractScriptPromise = null;

/**
 * Lazy-load the local vendored Tesseract.js bundle only when OCR is triggered.
 */
export async function loadLocalTesseract() {
  if (globalThis.Tesseract?.createWorker) return globalThis.Tesseract;
  if (!tesseractScriptPromise) {
    const src = new URL("../../vendor/tesseract/tesseract.min.js", import.meta.url).href;
    tesseractScriptPromise = import(src)
      .then((mod) => mod?.default || mod?.Tesseract || globalThis.Tesseract)
      .catch(async (importError) => {
        if (typeof document === "undefined" || !document.head) throw importError;
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = src;
          script.async = true;
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("Could not load local Tesseract OCR bundle."));
          document.head.appendChild(script);
        });
        return globalThis.Tesseract;
      });
  }
  const loaded = await tesseractScriptPromise;
  if (!loaded || typeof loaded.createWorker !== "function") {
    tesseractScriptPromise = null;
    throw new Error("Local Tesseract OCR assets are unavailable. Run npm install first.");
  }
  return loaded;
}

export function validateOcrImageFile(file) {
  if (!file || typeof file !== "object") {
    throw new TypeError("Choose an image file for OCR.");
  }
  const name = String(file.name || "");
  const type = String(file.type || "").toLowerCase();
  if (!SUPPORTED_IMAGE_MIME.has(type) && !SUPPORTED_IMAGE_EXT.test(name)) {
    throw new TypeError("Only PNG, JPEG, WebP, BMP or GIF images are supported for OCR.");
  }
  const size = Number(file.size || 0);
  if (!Number.isFinite(size) || size <= 0) {
    throw new TypeError("The selected image is empty.");
  }
  if (size > MAX_OCR_IMAGE_BYTES) {
    throw new RangeError("Image exceeds the 10 MB OCR limit.");
  }
  return { name: name || "image.png", type, size };
}

export function computePdfRasterViewport(page, {
  maxScale = MAX_OCR_PDF_SCALE,
  maxPixels = MAX_OCR_PDF_PIXELS
} = {}) {
  if (!page || typeof page.getViewport !== "function") {
    throw new TypeError("A PDF page with getViewport() is required.");
  }
  const baseViewport = page.getViewport({ scale: 1 });
  const baseWidth = Number(baseViewport?.width || 0);
  const baseHeight = Number(baseViewport?.height || 0);
  if (!Number.isFinite(baseWidth) || !Number.isFinite(baseHeight) || baseWidth <= 0 || baseHeight <= 0) {
    throw new RangeError("PDF page has invalid dimensions for OCR.");
  }
  const pixelBudgetScale = Math.sqrt(maxPixels / (baseWidth * baseHeight));
  const scale = Math.max(0.25, Math.min(maxScale, pixelBudgetScale));
  const viewport = page.getViewport({ scale });
  return {
    viewport,
    scale,
    width: Math.max(1, Math.floor(viewport.width)),
    height: Math.max(1, Math.floor(viewport.height))
  };
}

export async function rasterizePdfPageForOcr(pdfDocument, pageNumber, {
  createCanvas = (width, height) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  },
  maxScale = MAX_OCR_PDF_SCALE,
  maxPixels = MAX_OCR_PDF_PIXELS
} = {}) {
  if (!pdfDocument || typeof pdfDocument.getPage !== "function") {
    throw new TypeError("Open a PDF document before running page OCR.");
  }
  const pageIndex = Math.trunc(Number(pageNumber));
  if (!Number.isSafeInteger(pageIndex) || pageIndex < 1 || (pdfDocument.numPages && pageIndex > pdfDocument.numPages)) {
    throw new RangeError("Choose a valid PDF page number for OCR.");
  }
  const page = await pdfDocument.getPage(pageIndex);
  const { viewport, scale, width, height } = computePdfRasterViewport(page, { maxScale, maxPixels });
  const canvas = createCanvas(width, height);
  const canvasContext = canvas.getContext("2d");
  if (!canvasContext) throw new Error("Canvas 2D context is unavailable for PDF OCR.");
  await page.render({ canvasContext, viewport }).promise;
  return { canvas, pageNumber: pageIndex, width, height, scale };
}

export async function createLocalOcrWorker({
  TesseractImpl,
  loadTesseract = loadLocalTesseract,
  language = "eng+hin",
  onProgress = () => {}
} = {}) {
  if (!SUPPORTED_LANGUAGES.has(language)) {
    throw new TypeError("Choose English, Hindi, or both supported OCR languages.");
  }
  const impl = TesseractImpl === undefined ? await loadTesseract() : TesseractImpl;
  if (!impl || typeof impl.createWorker !== "function") {
    throw new Error("Local Tesseract OCR assets are unavailable. Run npm install first.");
  }
  const worker = await impl.createWorker(language, 1, {
    workerPath: new URL("../../vendor/tesseract/worker.min.js", import.meta.url).href,
    corePath: new URL("../../vendor/tesseract/core/", import.meta.url).href,
    langPath: new URL("../../vendor/tesseract/lang/", import.meta.url).href,
    gzip: true,
    logger: (message) => {
      if (typeof onProgress === "function") onProgress(message);
    }
  });
  let terminated = false;
  return Object.freeze({
    recognize: async (input) => {
      if (terminated) throw new Error("The OCR worker has been terminated.");
      if (!input) throw new TypeError("An image or rendered PDF page is required.");
      const result = await worker.recognize(input);
      const text = String(result?.data?.text || "").trim();
      const rawConfidence = result?.data?.confidence;
      const confidence = rawConfidence !== null && rawConfidence !== undefined && rawConfidence !== "" && Number.isFinite(Number(rawConfidence))
        ? Number(rawConfidence)
        : null;
      return { text, confidence, language };
    },
    terminate: async () => {
      if (terminated) return;
      terminated = true;
      await worker.terminate();
    }
  });
}
