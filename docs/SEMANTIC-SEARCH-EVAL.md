# Local Semantic-Search Evaluation Report (`B-064`)

**Date:** 2026-12-31  
**Benchmark script:** `scripts/benchmark-semantic-search.mjs`  
**Retrieval engine tested:** `src/study/knowledge-retrieval.js` (`retrieveKnowledgeChunks`, BM25 lexical + cosine similarity hybrid over `float32` and `int8` quantized vectors)  
**Verification test:** `tests/semantic-search-eval.test.mjs`

## Measured Size and Speed (Owner's Windows Laptop, 384-dim vectors)

| Chunks | Lexical BM25 | Hybrid (`float32`) | Hybrid (`int8`) | `float32` Storage | `int8` Storage | Savings | <= 150 ms Budget |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| 100 | 3.91 ms | 7.53 ms | 7.92 ms | 150.0 KB | 37.5 KB | 75% | Pass |
| 500 | 4.92 ms | 28.20 ms | 41.44 ms | 750.0 KB | 187.5 KB | 75% | Pass |
| 1,000 | 16.10 ms | 51.12 ms | 48.89 ms | 1,500.0 KB | 375.0 KB | 75% | Pass |

## Adoption Decision

1. **Keep BM25 lexical retrieval as the zero-download default.** It requires 0 MB of model weights, runs in ~16 ms at 1,000 chunks, and already retrieves 50/50 bilingual fixture queries in `B-077`.
2. **Do not bundle a browser ONNX/WASM neural embedding model into the default PWA shell.** Shipping a 50–100 MB embedding runtime would violate the low-end laptop performance budget (`docs/PERFORMANCE-BUDGET.md`) and bloat offline precaching.
3. **Support opt-in `int8` quantized embeddings when the owner enables a local provider.** `src/study/knowledge-retrieval.js` and `src/study/knowledge-store.js` already store and score `int8` vectors at 75% lower IndexedDB footprint (~375 KB per 1,000 384-d chunks) and ~49 ms query latency, suitable for an opt-in local Ollama embedding model (`nomic-embed-text`) without changing defaults.

## Dependency Audit Snapshot (`A-013`)

- `npm audit --omit=dev --json` on 2026-12-31 reported **0 vulnerabilities** (`info: 0, low: 0, moderate: 0, high: 0, critical: 0`) across 30 production dependencies.
