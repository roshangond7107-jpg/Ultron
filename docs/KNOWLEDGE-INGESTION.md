# Personal knowledge ingestion

The Study Hub offers an explicit **IMPORT SAVED STUDY DATA** action. It imports saved PDF/DOCX/PPTX/XLSX/CSV/TXT/Markdown/OCR documents plus notes, lessons, mistakes and tasks into the local knowledge source store.

- Each imported record becomes a source and a source-backed reference item.
- Re-importing the same saved record updates the same deterministic IDs rather than creating duplicates.
- Imported content is labeled **Unknown** by default. Importing a note, task or document does not verify its claims.
- User-supplied HTTP/HTTPS links can be saved as source records. The page is not fetched by this task.
- The knowledge library is stored in IndexedDB; no cloud sync or external inference is introduced.

This task creates source records and initial reference items. Full document chunking, retrieval and answer generation are separate tasks. Large source text is represented by a bounded initial excerpt until the chunk store is implemented.
