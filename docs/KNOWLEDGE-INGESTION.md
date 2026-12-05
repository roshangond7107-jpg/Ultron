# Local knowledge ingestion

The current Study Hub exposes an explicit **IMPORT SAVED STUDY DATA** action. It imports the saved notes, lessons, mistakes and tasks available in the local study workspace into the IndexedDB knowledge store.

- Each record becomes a source-backed reference item and bounded text chunks.
- Re-importing a record updates its deterministic source/item/chunk IDs.
- Chunks no longer present after a source is edited are removed, along with embeddings attached to those stale chunks.
- Imported claims remain **Unknown** until explicitly verified.
- No cloud sync, automatic background import, embedding model or external inference is enabled.

The ingestion module also supports document text supplied by a local document adapter. The Study Hub exposes safe user-supplied HTTP/HTTPS link saving; saving a link records its URL only and does not fetch the page. The current Study Hub UI does not yet expose document-file import controls.
