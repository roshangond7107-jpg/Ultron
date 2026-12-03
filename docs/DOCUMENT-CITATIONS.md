# Document citation format

ORACLE uses a stable, human-readable citation label for answers grounded in locally saved documents.

- One page: `[Biology.pdf, p. 4]`
- Consecutive pages: `[Biology.pdf, pp. 4–6]`
- Non-consecutive pages: `[Biology.pdf, pp. 4, 7]`

Each citation object also carries the document ID, chunk index and exact page-number array. The visible label is for readers; the structured fields are the durable reference for retrieval and later answer rendering.

Citations are created only from stored document chunks with a known source record and positive page numbers. Missing source metadata or page references produces no citation rather than an inferred page number. Source names are sanitized before display.

The Study Hub's **SHOW PAGE CITATIONS** control previews references from the selected saved PDF. No cloud service is involved.
