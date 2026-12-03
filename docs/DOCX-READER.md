# Local DOCX reader

ORACLE reads the main WordprocessingML document part from `.docx` files using a locally vendored JSZip bundle and the browser's XML parser. It extracts paragraph text, formatted runs, tabs, explicit line breaks and table-cell paragraphs.

- Run `npm install` after cloning or updating to copy JSZip into `vendor/jszip/`.
- Select a DOCX file in the Study Hub DOCX Reader. The file is parsed locally and extracted text is saved to IndexedDB.
- The extracted text can be loaded into the shared text area for search and read-aloud.
- The reader does not execute macros, embedded objects, external links or document scripts.
- Compressed files are limited to 25 MB and the main document XML part to 20 MB to protect lower-powered devices.

Headers, footers, tracked-change metadata, comments and embedded media are not currently extracted. The original DOCX file is never modified or uploaded.
