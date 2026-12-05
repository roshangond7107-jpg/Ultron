# PDF reading position and bookmarks

The local PDF document store uses IndexedDB schema version 3. It keeps reading progress and bookmark records alongside each saved document, without enabling a sync service.

## Reading position

Each document may contain a one-based page position, update timestamp, monotonically increasing local revision and `syncState: "local"`. The Study Hub saves the position when the user explicitly chooses a page with **GO TO PDF PAGE**. When the same local PDF is opened again, the saved page is restored in the browser preview when supported.

## Bookmarks

Bookmarks have a stable local ID, document ID, one-based page, sanitized label, creation/update timestamps, revision and `deletedAt`. Removing a bookmark creates a tombstone rather than deleting the record, leaving a future sync layer enough information to propagate deletion. Repeated saves of the same page and label are deduplicated.

Re-extracting a PDF preserves its reading position and bookmarks when the page remains valid. If a new extraction reveals a smaller page count, out-of-range progress and active bookmarks are discarded; deletion tombstones are retained.

All data stays in this browser's IndexedDB. `syncState: "local"` is metadata for possible future reconciliation only; it does not mean cloud sync exists.
The lightweight Study Workspace metadata record is reused when the selected file has the same sanitized filename, byte size and last-modified timestamp. This lets the same local file recover its saved position without storing PDF bytes. Files without a usable last-modified timestamp receive a fresh local record rather than being matched by filename alone.
