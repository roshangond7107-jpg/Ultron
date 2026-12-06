# Local OCR for English and Hindi

ORACLE can recognize text in local images and scanned PDF pages using locally vendored Tesseract.js assets (`tesseract.js`, `tesseract.js-core`, `@tesseract.js-data/eng`, and `@tesseract.js-data/hin`).

## Setup and usage

1. `npm install` (or `npm ci`) runs `npm run vendor:ocr`, placing the worker, WASM core, and English/Hindi traineddata under `vendor/tesseract/`.
2. Open **Study Hub** and select an OCR language: **English + Hindi (`eng+hin`)**, **English (`eng`)**, or **Hindi (`hin`)**.
3. Choose an image (`.png`, `.jpg`, `.webp`, `.bmp`, `.gif`) or open a PDF and click **OCR CURRENT PDF PAGE**.
4. OCR output is saved locally in IndexedDB (image OCR as a local text record; PDF page OCR merged into the PDF's saved page records).

## Device & privacy safeguards

- Image uploads are capped at **10 MB**; PDF page rasterization is capped at **1.5x scale** and **8 megapixels**.
- Tesseract assets are lazy-loaded only when the user runs OCR (never on app startup) and the worker is terminated immediately after completion or cancellation.
- Quality ratings (`High`, `Moderate`, `Low`, `Unrated`) in `src/study/ocr-quality.js` are heuristic indicators only and never fabricate a confidence score.
- All OCR processing happens locally in the browser; no files or pages leave the device.
