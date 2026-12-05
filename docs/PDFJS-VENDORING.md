# Local PDF.js assets

ORACLE uses the browser build from `pdfjs-dist` **4.10.38**. The main module, matching worker and Apache-2.0 license are copied into `vendor/pdfjs/4.10.38/` during development setup and the GitHub Pages build. The application does not load PDF.js from a CDN.

## Local setup

From the repository root, run:

```sh
npm install --no-save --no-package-lock --ignore-scripts pdfjs-dist@4.10.38
npm run vendor:pdfjs
npm run vendor:pdfjs:check
```

The package is installed into ignored `node_modules/`; generated browser assets live in the ignored build output folder `vendor/pdfjs/4.10.38/`. Do not commit generated vendor files. The deployment workflow recreates and verifies them before uploading the Pages artifact.

## Offline behavior

The service worker pre-caches the three generated assets in a dedicated cache named `oracle-pdfjs-4.10.38`. Keeping this separate from the application-shell cache avoids invalidating the app-shell fingerprint when the PDF.js package is regenerated. The active PDF.js cache is preserved during activation; older versioned PDF.js caches are cleaned up. Offline requests check the application cache first, then the PDF.js cache.

Keep the browser module and worker on the exact same pinned version. To upgrade, change the version in `scripts/copy-pdfjs.mjs`, the Study Hub loader path, the workflow install steps, the service-worker cache name and precache paths, then update this document and tests together.

## Study Hub limits

PDF preview uses the browser's local file URL. Text extraction uses PDF.js locally and is limited to files up to 50 MB, the first 300 pages, and 5 MB of extracted text in this initial slice. Batched extraction, progress reporting and cancellation are available. Extracted text is saved only after an explicit **Save text to library** action; saved text lives in browser IndexedDB, can be reopened or deleted in Study Hub, and is not uploaded or included in the Study Hub JSON backup. The local library is limited to 25 documents and 5 MB of text per document. Scanned-page OCR, page-linked chunks, citations and reading-position sync remain later stages. No PDF contents are uploaded by this workflow.

## Page-aware chunks

Each extracted page is retained as a separate local page record. The IndexedDB document store builds overlapping text chunks (1,200 characters by default, with up to 150 characters of overlap) and records the exact source page number, character offsets, and document-scoped chunk ID. Chunks never cross page boundaries. The database schema advances to version 2; existing saved text is upgraded lazily the first time it is opened, using its existing `[Page N]` markers. No text is sent to a server.
