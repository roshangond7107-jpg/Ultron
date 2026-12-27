import test from "node:test";
import assert from "node:assert/strict";
import { searchLocalKnowledge } from "../src/study/local-knowledge-search.js";

test("searchLocalKnowledge searches across knowledge store, personal memory, research archives, and approved docs with provenance", async () => {
  const knowledgeStore = {
    listSources: async () => [{ id: "src-bio", title: "NCERT Biology", fileName: "ncert-bio.pdf", createdAt: 1000 }],
    listChunks: async () => [
      { id: "c1", sourceId: "src-bio", chunkIndex: 0, pageNumber: 42, text: "Mitochondria produce ATP through oxidative phosphorylation." },
      { id: "c2", sourceId: "src-bio", chunkIndex: 1, pageNumber: 55, text: "Chloroplasts carry out photosynthesis in plant cells." }
    ]
  };
  const personalMemory = {
    listFacts: () => [
      { id: "f1", topic: "exam", content: "Revise ATP synthesis and oxidative phosphorylation before Friday.", updatedAt: 2000 }
    ],
    listProjects: () => [
      { id: "p1", name: "ORACLE Study", summary: "Offline flashcard and PDF revision workspace", status: "active", updatedAt: 3000 }
    ]
  };
  const researchArchives = [
    {
      id: "arch-1",
      title: "Cellular Respiration Notes",
      url: "https://example.org/atp",
      topic: "biology",
      summary: "Oxidative phosphorylation yields ATP in mitochondrial cristae.",
      savedAt: 4000
    }
  ];
  const approvedDocuments = [
    {
      id: "doc-1",
      name: "lab-report.txt",
      path: "C:\\Users\\Owner\\Documents\\Study\\lab-report.txt",
      pageNumber: 3,
      text: "Measured ATP synthase activity in isolated mitochondria."
    }
  ];

  const result = await searchLocalKnowledge("ATP oxidative phosphorylation", {
    knowledgeStore,
    personalMemory,
    researchArchives,
    approvedDocuments,
    limit: 10
  });

  assert.equal(result.totalCandidates, 6);
  assert.deepEqual(
    result.sourcesSearched.sort(),
    ["approved-document", "knowledge-store", "personal-memory", "research-archive"]
  );
  assert.ok(result.results.length >= 3);
  assert.ok(result.results.every(r => r.score > 0 && r.provenance && r.provenance.citation));

  const origins = new Set(result.results.map(r => r.provenance.origin));
  assert.ok(origins.has("knowledge-store"));
  assert.ok(origins.has("personal-memory"));
  assert.ok(origins.has("research-archive"));

  const ksHit = result.results.find(r => r.provenance.origin === "knowledge-store");
  assert.equal(ksHit.provenance.pageNumber, 42);
  assert.match(ksHit.provenance.citation, /NCERT Biology.*p\. 42/);
});

test("searchLocalKnowledge handles empty stores and rejects blank queries", async () => {
  await assert.rejects(() => searchLocalKnowledge("   "), /Enter a search query/);
  const empty = await searchLocalKnowledge("photosynthesis");
  assert.equal(empty.totalCandidates, 0);
  assert.deepEqual(empty.results, []);
});
