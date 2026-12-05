# Local document citations

ORACLE formats citations only from saved document chunks and the matching IndexedDB document record.

## Display format

- One page: `[Biology.pdf, p. 4]`
- Consecutive pages: `[Biology.pdf, pp. 4–6]`
- Non-consecutive pages: `[Biology.pdf, pp. 4, 7]`

Citation objects carry the document ID, sanitized source name, exact page-number array and chunk index. Visible citations are deduplicated by document and page range, so multiple chunks from one page do not repeat the same label.

## Validation

- A chunk must identify a document, and its document ID must match the loaded source record.
- Page numbers must be positive integers and are bounded to the extracted page range.
- Source names are sanitized before display.
- Missing source metadata or page references produce no citation; ORACLE does not infer a page number.
- Forged label-only objects are not appended as citations.

## Study Hub

The **SHOW PAGE CITATIONS** action previews source/page references for a saved PDF. This is a local preview and citation-formatting foundation; it does not yet automatically attach citations to generated AI answers.
