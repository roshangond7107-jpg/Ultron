# Local semantic-search evaluation (B-064)

**Decision: do not add an embedding model to the default ORACLE build yet.** Keep the existing lexical search as the default and run a device benchmark before adopting any model. The project is offline-first, and the current target laptop is a 2-core Intel i3-6100U with 12 GB RAM and Intel HD Graphics 520; actual inference speed has not been measured on that machine.

## Candidate comparison

| Candidate | Language fit | Published model facts | Approximate weight footprint | Assessment |
|---|---|---|---|---|
| `sentence-transformers/all-MiniLM-L6-v2` | English-focused; not the bilingual choice | 22.7M parameters, 384-dimensional embeddings | About 91 MB FP32 or 23 MB int8 by parameter-count arithmetic, before tokenizer/runtime/ONNX overhead | Smallest candidate, but does not meet the Hindi + English requirement. |
| `intfloat/multilingual-e5-small` | Multilingual; model card lists 94 languages and describes support for 100 | 118M parameters, 12 layers, 384 dimensions, up to 512 tokens; retrieval inputs use `query: ` and `passage: ` prefixes | About 472 MB FP32, 236 MB FP16 or 118 MB int8 by parameter-count arithmetic. A 16-bit weight listing is about 235 MB; tokenizer/runtime files are extra. | Best first candidate for an optional bilingual prototype, but the download and CPU inference cost must be measured. |
| `paraphrase-multilingual-MiniLM-L12-v2` ONNX port | Multilingual | 384 dimensions; maximum sequence length 128 | Published ONNX file size: 0.44 GB | Too large for the first default-build experiment on the target laptop. |

Model references:
- [all-MiniLM-L6-v2 model card](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2)
- [multilingual-e5-small model card](https://huggingface.co/intfloat/multilingual-e5-small)
- [multilingual MiniLM ONNX model card](https://huggingface.co/onnx-models/paraphrase-multilingual-MiniLM-L12-v2-onnx)

The raw FP32/FP16/int8 numbers above are parameter-count estimates, not measured browser download sizes. Real package sizes include tokenizer files, ONNX graph/runtime assets and model-specific quantization overhead.

## Browser runtime

[Transformers.js](https://huggingface.co/docs/transformers.js) can run ONNX models in the browser. Its documented default browser backend is CPU through WebAssembly; WebGPU can be selected when supported. The documentation describes quantized data types including q8 and q4 for reducing download and inference cost, while also warning that WebGPU remains experimental in some browsers.

For ORACLE, the evaluation should start with CPU/WASM because it is the broadest fallback. WebGPU should be an optional acceleration path, never a requirement for search.

## Target-device assessment

The target laptop has limited CPU parallelism compared with modern machines. An embedding model would compete with PDF parsing, OCR, browser speech synthesis and the rest of the Study Hub for CPU time and memory. The current app should therefore avoid loading model weights during startup.

Storage for the vectors themselves is comparatively small: a 384-dimensional float32 vector is 1,536 bytes before metadata/index overhead (about 1.5 MB per 1,000 chunks). The expensive part is model weights, runtime memory and embedding computation—not the vector array alone.

No speed claim is made in this report. The i3-6100U has not been benchmarked by this repository or on the user's device.

## Proposed on-device benchmark gate

Before adopting a model, run an opt-in local benchmark on the actual target laptop and record:

1. Cold download size and first-load time, including tokenizer and runtime assets.
2. Model initialization time after download.
3. Warm query-embedding latency (median and p95) for English, Hindi and mixed Hinglish queries.
4. Indexing time for 100, 500 and 1,000 study chunks.
5. Peak memory increase and whether the browser remains responsive while PDF reading/OCR is idle.
6. Retrieval quality on a small, manually checked bilingual set of at least 30 queries with known relevant passages.
7. Offline behavior after the first successful download and browser restart.

Proposed release gates (targets, not measured results):
- One-time model + tokenizer download at or below 150 MB.
- Model initialization at or below 20 seconds on the target laptop.
- Warm query embedding p95 at or below 3 seconds.
- Indexing 1,000 chunks at or below 60 seconds.
- Incremental memory below 1 GB, with no visible UI lockup.
- Hindi and English retrieval must both improve over the current lexical baseline on the same test set.

If the candidate misses these gates, retain lexical search and consider a smaller distilled multilingual model or an opt-in desktop/native worker rather than weakening the offline-first default.

## Recommendation

1. Keep current lexical search as the zero-download default.
2. If the user opts in to a semantic-search experiment, evaluate a quantized multilingual-e5-small ONNX build first.
3. Do not bundle model weights, add Transformers.js to the default dependency graph, or precache a large model until the target-device benchmark passes.
4. If adopted later, build embeddings only on explicit user action, persist them locally, version the embedding model, and allow users to delete/rebuild the index.

**Status:** evaluation report complete; model adoption intentionally deferred pending real device measurements.
