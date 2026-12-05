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

PDF preview uses the browser's local file URL. Text extraction uses PDF.js locally and is limited to files up to 50 MB, the first 300 pages, and 5 MB of extracted text in this initial slice. Batched extraction, progress reporting and cancellation are available. Scanned-page OCR, persisted extracted text, page citations and reading-position sync remain later stages. No PDF contents are uploaded by this workflow.

## Saved extracted text

Study Hub can explicitly save extracted text to the browser's local IndexedDB database. The library keeps metadata separate from text when listing saved items, supports loading and explicit deletion, and is capped at 25 documents with a 5 MB extracted-text limit per document. It never silently evicts older saved documents to make room; the user must delete an item before the library accepts another. Saved text stays in that browser profile on that device and is not synced or uploaded by this feature. Browser site-data clearing may remove it.
