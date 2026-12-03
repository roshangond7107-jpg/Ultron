# Local OCR for English and Hindi

ORACLE can recognize text in local images and rendered pages of a selected PDF using a locally vendored Tesseract.js worker, WASM core and traineddata for English (`eng`) and Hindi (`hin`).

## Setup and use

1. Run `npm install` to vendor the OCR worker, core files and language data under `vendor/tesseract/`.
2. Open the Study Hub and choose English, Hindi or both.
3. Select an image, or open a PDF and use **OCR CURRENT PDF PAGE** for a scanned page.
4. OCR output is saved in IndexedDB. PDF page OCR is appended to the original saved PDF record with a page reference; image OCR is saved as a separate text record.

## Device safeguards

- Image uploads are limited to 10 MB.
- PDF pages are rasterized at a scale capped at 1.5 and approximately 8 megapixels.
- The worker is terminated after each job to release memory. A cancel control is available.
- OCR is optional and can be slow on lower-powered devices; use one page at a time.
- The first OCR run loads the bundled local worker, WASM core and language data. The service worker caches fetched local assets for subsequent offline use.

All processing stays in the browser. No image or PDF is uploaded, and no remote OCR API is used. OCR confidence is recorded when Tesseract reports it; OCR text should be reviewed for recognition errors.
