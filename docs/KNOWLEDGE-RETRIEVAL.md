# Local hybrid knowledge retrieval

The retrieval module combines local BM25 keyword relevance with optional cosine similarity from embeddings already stored in the local knowledge database.

- **Lexical-only default:** when no query embedding is supplied, search uses BM25 and downloads nothing.
- **Hybrid mode:** when the caller explicitly supplies a query vector and model ID, stored vectors from that same model are compared with cosine similarity.
- **Quantized vectors:** int8 vectors are dequantized using their stored scale before comparison.
- **Provenance:** results retain source ID, chunk ID, offsets, page/slide/section locator and matched query terms so a later answer layer can cite its source.
- **Fallback:** chunks without an embedding for the selected model still receive lexical scores; no missing vector is invented.
- **Bounds:** at most 5,000 chunks are searched per request and no more than 50 results are returned.

This module does not load a model, generate embeddings, fetch network data or assert that retrieved text is true. A future opt-in embedding provider can create query vectors; until then, lexical retrieval remains fully functional and zero-download.
