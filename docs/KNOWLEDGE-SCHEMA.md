# Personal knowledge schema

The knowledge store is local-first and separates source records from knowledge claims.

## Sources

A source records its type (`note`, `pdf`, `docx`, `pptx`, `xlsx`, `csv`, `txt`, `md`, `study-record` or `link`), origin (`local-file`, `study-record` or `user-link`), title, optional URL/document/collection IDs, tags, metadata and timestamps. Link sources require HTTP or HTTPS URLs and the `user-link` origin.

## Knowledge items

Each item has a type (`fact`, `definition`, `question`, `summary`, `concept`, `task` or `reference`), text, optional source and collection IDs, tags, evidence references, confidence and one explicit truth state:

- **verified** — requires a verification method and timestamp. It must have source evidence unless the user explicitly confirms it.
- **inferred** — requires an inference method and a saved source or evidence reference. Confidence, when supplied, is bounded from 0 to 1.
- **unknown** — records that available information is insufficient; it cannot carry a verification method or confidence score.

Evidence references contain a source ID, optional chunk ID, page/slide/section locator and a short excerpt. The store validates that referenced sources exist before saving an item.

## Collections and storage

Collections group items by a user-defined name and type. Sources, items and collections are stored in the `oracle-knowledge` IndexedDB database. No cloud sync or external inference is introduced by this schema task.

Later knowledge tasks build ingestion, chunk storage, retrieval, citation-only answers, per-collection permissions and deletion workflows on top of these records. This schema does not itself claim that a source is factually correct; the truth-state label records the verification process and its provenance.
