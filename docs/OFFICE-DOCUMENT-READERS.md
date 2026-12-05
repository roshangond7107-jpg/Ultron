# Local DOCX and PPTX readers

Study Hub can extract text from .docx and .pptx files entirely in the browser. JSZip is pinned, generated into vendor/jszip/, and cached by the service worker so the readers work offline after the app has been installed and its assets cached.

## Supported content

- DOCX: paragraphs, formatted text runs, explicit tabs and line breaks, and text inside table cells
- PPTX: text from slide shapes and tables, ordered by the actual numeric slide filename
- Extracted text is saved to the existing local IndexedDB document library and can be reopened, searched, read aloud, cited by section/slide, or deleted there

## Safety limits

- Compressed Office file: 25 MB maximum
- DOCX main document XML: 20 MB maximum
- PPTX: at most 300 slides, 20 MB per slide XML, 50 MB aggregate slide XML, and 5 MB extracted text
- XML with DOCTYPE or ENTITY declarations is rejected
- ZIP contents are read in memory only; no archive paths are extracted to disk
- Macros, embedded objects, external links, animations, speaker notes, images and chart data are not executed or fetched

## Setup

npm install installs pinned PDF.js, JSZip and the test XML parser, then generates local PDF.js and JSZip assets through the postinstall hook. CI verifies generated assets and the service-worker cache fingerprint before tests or deployment.

The original Office file is never modified or uploaded. DOCX is represented as one logical section in the local document library; PPTX retains original slide numbers, including gaps.
