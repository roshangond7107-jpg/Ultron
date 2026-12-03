# Local PPTX reader

ORACLE reads slide text from `.pptx` presentations using the locally vendored JSZip bundle and the browser XML parser.

- Run `npm install` once to prepare the local JSZip bundle.
- Select a PPTX in the Study Hub PPTX Reader. Slide XML is read locally and extracted text is saved in IndexedDB.
- Slide parts are ordered numerically, and extracted text is labeled with its slide number.
- The reader does not execute macros, external links, embedded objects or media.
- Compressed presentations are limited to 25 MB, each slide XML part to 20 MB, and the presentation to 5,000 slides.

Text in slide shapes and tables is supported. Speaker notes, animations, charts, images and embedded media are not currently extracted. The original presentation is never modified or uploaded.
