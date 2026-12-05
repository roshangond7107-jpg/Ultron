# Local document citations

ORACLE can preview page citations for a saved PDF in Study Hub.

- One page: `[Biology.pdf, p. 4]`
- Consecutive pages: `[Notes.pdf, pp. 4–6]`
- Non-consecutive pages: `[Notes.pdf, pp. 4, 7]`

Citation records retain the source document ID, page-number array and contributing chunk indexes. Multiple chunks from the same document page are grouped into one visible page citation.

Citations are produced only when a chunk's document ID matches an existing saved-document record and contains positive page numbers. Missing or mismatched source metadata produces no citation; the UI never guesses page numbers.

The preview is local and read-only. It does not claim that an AI-generated answer is grounded in a document unless a future retrieval/answer workflow supplies the actual supporting chunks.
