# Reading-position and bookmark schema

The local PDF document store uses schema version 3 for reading progress and bookmarks. It is designed so a future sync layer can reconcile changes without changing the current offline-first behavior.

## Reading position

Each document may contain:

- `page`: one-based current page
- `updatedAt`: timestamp in milliseconds
- `revision`: monotonically increasing local revision
- `syncState`: currently `local`; no sync service is enabled

## Bookmarks

Each bookmark has a stable ID, document ID, one-based page, label, creation/update timestamps, revision, and `deletedAt`. Deletion writes a tombstone instead of removing the record, so a future sync layer can propagate deletions. The UI lists active bookmarks by default; callers can request tombstones for reconciliation.

Re-extracting a PDF preserves its reading position and bookmarks. Removing the saved document deletes its local metadata, extracted text, chunks and bookmarks together.

All records remain in IndexedDB on this device. This schema does not enable cloud sync or transmit documents.
