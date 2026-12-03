# Locally vendored PDF.js

ORACLE pins `pdfjs-dist` to **4.10.38** (Apache-2.0). The npm install hook copies the minified browser module, its matching worker, and the upstream license into `vendor/pdfjs/`.

## Setup

Run `npm install` once after cloning or updating the project. To refresh the local copies explicitly, run `npm run vendor:pdfjs`.

The browser app loads only `vendor/pdfjs/pdf.min.mjs` and `vendor/pdfjs/pdf.worker.min.mjs`; PDF extraction does not depend on a third-party CDN at runtime. Keep the library and worker on the same exact version.

The vendored files are generated from the pinned npm package and are not hand-edited. Do not remove the license file. If changing PDF.js versions, update the exact dependency pin, regenerate the assets, test PDF extraction offline, and bump the service-worker cache version.

If the install hook has not run yet, the app reports that the local PDF reader is unavailable; run `npm install` rather than enabling a remote fallback.
