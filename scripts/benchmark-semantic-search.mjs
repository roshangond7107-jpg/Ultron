import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { retrieveKnowledgeChunks } from "../src/study/knowledge-retrieval.js";

const DEFAULT_QUERIES = [
  "spaced repetition flashcard exam schedule",
  "photosynthesis chloroplast light reaction notes",
  "windows capability broker approval policy"
];

function deterministicVector(seed, dimensions) {
  const vec = new Float32Array(dimensions);
  let state = (seed + 1) * 2654435761 >>> 0;
  for (let i = 0; i < dimensions; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    vec[i] = ((state / 0xffffffff) * 2) - 1;
  }
  return vec;
}

function quantizeInt8(floatVec) {
  let maxAbs = 0;
  for (let i = 0; i < floatVec.length; i++) {
    const abs = Math.abs(floatVec[i]);
    if (abs > maxAbs) maxAbs = abs;
  }
  const scale = maxAbs > 0 ? maxAbs / 127 : 1;
  const vector = new Int8Array(floatVec.length);
  for (let i = 0; i < floatVec.length; i++) {
    vector[i] = Math.max(-127, Math.min(127, Math.round(floatVec[i] / scale)));
  }
  return { vector, scale, quantization: "int8" };
}

function buildSyntheticCorpus(count, dimensions, modelId) {
  const topics = [
    "spaced repetition flashcard review exam planner weak topics",
    "photosynthesis chloroplast light reaction calvin cycle biology",
    "windows capability broker least privilege approval policy audit",
    "local offline pdf extraction indexeddb chunk storage bookmarks"
  ];
  const chunks = [];
  const floatEmbeddings = [];
  const int8Embeddings = [];
  for (let i = 0; i < count; i++) {
    const id = `chunk-${i}`;
    chunks.push({
      id,
      sourceId: `doc-${Math.floor(i / 20)}`,
      chunkIndex: i % 20,
      pageNumber: (i % 20) + 1,
      text: `${topics[i % topics.length]} section ${i} study notes summary example ${i * 7}`
    });
    const raw = deterministicVector(i, dimensions);
    floatEmbeddings.push({ chunkId: id, modelId, vector: raw, quantization: "float32" });
    const q = quantizeInt8(raw);
    int8Embeddings.push({ chunkId: id, modelId, vector: q.vector, scale: q.scale, quantization: "int8" });
  }
  return { chunks, floatEmbeddings, int8Embeddings };
}

function measureAverageMs(fn, runs) {
  const start = performance.now();
  for (let i = 0; i < runs; i++) fn(i);
  return Number(((performance.now() - start) / runs).toFixed(2));
}

export function evaluateLocalSemanticSearch({
  chunkCounts = [100, 500, 1000],
  dimensions = 384,
  modelId = "local-eval-384d",
  queries = DEFAULT_QUERIES,
  latencyBudgetMs = 150
} = {}) {
  const queryVec = deterministicVector(42, dimensions);
  const rows = [];

  for (const count of chunkCounts) {
    const { chunks, floatEmbeddings, int8Embeddings } = buildSyntheticCorpus(count, dimensions, modelId);
    const lexicalMs = measureAverageMs(
      i => retrieveKnowledgeChunks(queries[i % queries.length], chunks, { limit: 8 }),
      queries.length
    );
    const hybridFloatMs = measureAverageMs(
      i => retrieveKnowledgeChunks(queries[i % queries.length], chunks, {
        queryEmbedding: queryVec,
        embeddings: floatEmbeddings,
        modelId,
        limit: 8
      }),
      queries.length
    );
    const hybridInt8Ms = measureAverageMs(
      i => retrieveKnowledgeChunks(queries[i % queries.length], chunks, {
        queryEmbedding: queryVec,
        embeddings: int8Embeddings,
        modelId,
        limit: 8
      }),
      queries.length
    );

    const floatBytes = count * dimensions * 4;
    const int8Bytes = count * dimensions;
    rows.push({
      chunkCount: count,
      dimensions,
      lexicalMs,
      hybridFloatMs,
      hybridInt8Ms,
      floatStorageKB: Number((floatBytes / 1024).toFixed(1)),
      int8StorageKB: Number((int8Bytes / 1024).toFixed(1)),
      int8SavingsPercent: Number((((floatBytes - int8Bytes) / floatBytes) * 100).toFixed(1)),
      withinLatencyBudget: hybridInt8Ms <= latencyBudgetMs
    });
  }

  const maxRow = rows[rows.length - 1];
  return {
    evaluatedAt: new Date().toISOString(),
    dimensions,
    latencyBudgetMs,
    rows,
    recommendation: maxRow.withinLatencyBudget
      ? "Keep BM25 lexical retrieval as the zero-download default; enable opt-in int8 quantized embeddings (75% smaller than float32) only when the owner chooses a local embedding model (e.g. Ollama nomic-embed-text). Do not bundle a 50-100 MB neural embedding runtime into the default PWA shell."
      : "Keep BM25 lexical retrieval as the default and restrict neural embeddings to smaller chunk windows or optional local Ollama embeddings."
  };
}

const isCli = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isCli) {
  const report = evaluateLocalSemanticSearch();
  console.log(JSON.stringify(report, null, 2));
}
