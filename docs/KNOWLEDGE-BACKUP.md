# Knowledge export and import

ORACLE can export the local knowledge library as a versioned JSON backup and import it into another browser profile or after clearing local storage.

The bundle contains collections, sources, knowledge items, chunks, model-specific embeddings and typed relationships. Import is a merge by record ID: existing records are kept and never overwritten. Missing references, duplicate IDs inside a bundle, unsupported versions, excessive record counts and files over 50 MB are rejected before writes.

Collection permissions are reset to deny-by-default during import. The user can explicitly opt in to restoring the saved assistant/exporter permissions in the import UI. No data is uploaded to a server; export creates a local JSON download and import reads a file selected by the user.

The export includes locally stored text and provenance metadata, so the JSON file may contain private notes and study material. Store it securely. Import does not fetch links or external files, and it does not overwrite originals in the document store.
