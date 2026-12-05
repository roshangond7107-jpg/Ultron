# Knowledge chunks and optional embedding storage

Knowledge sources can be split into bounded text chunks with stable IDs and source offsets. Page, slide and sheet markers are retained as locators so later retrieval can cite the originating document section.

The IndexedDB knowledge database is upgraded to include `chunks` and `embeddings` stores. Chunk records reference an existing source. Embedding records reference an existing chunk and a versioned model ID; float32 and int8 vectors are supported with dimension and scale validation.

**No embedding model is installed or run by this task.** The embedding store is an optional persistence interface for a future explicitly selected model. B-064's evaluation remains in force: lexical search stays the default until real target-device measurements justify a model. The UI reports the number of stored embeddings and makes clear that no model is installed by default.

Re-importing the same source produces deterministic chunk IDs and updates existing chunks rather than creating duplicates. Chunk and embedding deletion methods are available for later source/model cleanup workflows.
