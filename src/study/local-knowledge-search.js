/**
 * Unified local knowledge search across Study Hub documents, approved files,
 * research archives, and personal memory with explicit provenance (W-032).
 */
import { retrieveKnowledgeChunks } from "./knowledge-retrieval.js";

function cleanText(value, maxLen = 2000) {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, " ").slice(0, maxLen);
}

function formatCitation(meta) {
  const parts = [];
  if (meta.title) parts.push(meta.title);
  if (Number.isFinite(meta.pageNumber)) parts.push(`p. ${meta.pageNumber}`);
  if (Number.isFinite(meta.slideNumber)) parts.push(`slide ${meta.slideNumber}`);
  if (meta.sectionName) parts.push(meta.sectionName);
  if (meta.location && meta.location !== meta.title) parts.push(meta.location);
  return parts.join(" · ") || "Local record";
}

export async function searchLocalKnowledge(query, {
  knowledgeStore = null,
  personalMemory = null,
  researchArchives = [],
  approvedDocuments = [],
  limit = 10
} = {}) {
  const cleanQuery = cleanText(query, 400);
  if (!cleanQuery) {
    throw new TypeError("Enter a search query.");
  }

  const chunks = [];
  const metaByChunkId = new Map();
  const sourcesSearched = new Set();

  // 1. Study Hub knowledge store
  if (knowledgeStore && typeof knowledgeStore.listChunks === "function") {
    const storeChunks = await knowledgeStore.listChunks({});
    const sourceMap = new Map();
    if (typeof knowledgeStore.listSources === "function") {
      const sources = await knowledgeStore.listSources();
      for (const s of sources || []) {
        if (s?.id) sourceMap.set(s.id, s);
      }
    }
    for (const chunk of storeChunks || []) {
      if (!chunk?.text) continue;
      const id = `ks:${chunk.id || chunks.length}`;
      const src = sourceMap.get(chunk.sourceId);
      const title = cleanText(src?.title || src?.name || chunk.sourceId || "Study Document", 140);
      const location = cleanText(src?.path || src?.fileName || chunk.sourceId || "Study Hub", 240);
      chunks.push({ ...chunk, id, sourceId: chunk.sourceId || "knowledge-store" });
      metaByChunkId.set(id, {
        origin: "knowledge-store",
        title,
        location,
        pageNumber: chunk.pageNumber ?? null,
        slideNumber: chunk.slideNumber ?? null,
        sectionName: chunk.sectionName ?? null,
        recordedAt: src?.updatedAt ?? src?.createdAt ?? null
      });
      sourcesSearched.add("knowledge-store");
    }
  }

  // 2. Personal memory facts and projects
  if (personalMemory) {
    const facts = typeof personalMemory.listFacts === "function" ? personalMemory.listFacts() : [];
    for (const fact of facts || []) {
      if (!fact?.content) continue;
      const id = `mem:${fact.id || chunks.length}`;
      chunks.push({
        id,
        sourceId: `memory:${fact.topic || "personal"}`,
        chunkIndex: chunks.length,
        text: `${fact.topic || "personal"}: ${fact.content}`
      });
      metaByChunkId.set(id, {
        origin: "personal-memory",
        title: `Memory (${fact.topic || "personal"})`,
        location: `topic:${fact.topic || "personal"}`,
        pageNumber: null,
        slideNumber: null,
        sectionName: fact.topic || "personal",
        recordedAt: fact.updatedAt ?? fact.createdAt ?? null
      });
      sourcesSearched.add("personal-memory");
    }

    const projects = typeof personalMemory.listProjects === "function" ? personalMemory.listProjects() : [];
    for (const proj of projects || []) {
      const text = cleanText(`${proj?.name || ""} ${proj?.summary || ""}`, 600);
      if (!text) continue;
      const id = `proj:${proj.id || chunks.length}`;
      chunks.push({ id, sourceId: `project:${proj.id || proj.name}`, chunkIndex: chunks.length, text });
      metaByChunkId.set(id, {
        origin: "personal-memory",
        title: `Project: ${proj.name || "Untitled"}`,
        location: `status:${proj.status || "active"}`,
        pageNumber: null,
        slideNumber: null,
        sectionName: "project",
        recordedAt: proj.updatedAt ?? proj.createdAt ?? null
      });
      sourcesSearched.add("personal-memory");
    }
  }

  // 3. Local research archives
  for (const archive of Array.isArray(researchArchives) ? researchArchives : []) {
    const text = cleanText(archive?.text || archive?.summary || "", 4000);
    if (!text) continue;
    const id = `arch:${archive.id || chunks.length}`;
    const title = cleanText(archive.title || archive.topic || "Research Archive", 140);
    const location = cleanText(archive.url || archive.path || archive.id || "research-archive", 260);
    chunks.push({ id, sourceId: archive.id || id, chunkIndex: chunks.length, text });
    metaByChunkId.set(id, {
      origin: "research-archive",
      title,
      location,
      pageNumber: null,
      slideNumber: null,
      sectionName: archive.topic || null,
      recordedAt: archive.savedAt ?? archive.updatedAt ?? null
    });
    sourcesSearched.add("research-archive");
  }

  // 4. Approved local documents
  for (const doc of Array.isArray(approvedDocuments) ? approvedDocuments : []) {
    const text = cleanText(doc?.text || doc?.excerpt || "", 4000);
    if (!text) continue;
    const id = `doc:${doc.id || doc.path || chunks.length}`;
    const title = cleanText(doc.name || doc.title || "Approved Document", 140);
    const location = cleanText(doc.path || doc.name || id, 260);
    chunks.push({
      id,
      sourceId: doc.id || location,
      chunkIndex: chunks.length,
      text,
      pageNumber: doc.pageNumber ?? null,
      sectionName: doc.sectionName ?? null
    });
    metaByChunkId.set(id, {
      origin: "approved-document",
      title,
      location,
      pageNumber: doc.pageNumber ?? null,
      slideNumber: null,
      sectionName: doc.sectionName ?? null,
      recordedAt: doc.modifiedAt ?? null
    });
    sourcesSearched.add("approved-document");
  }

  if (chunks.length === 0) {
    return Object.freeze({
      query: cleanQuery,
      totalCandidates: 0,
      sourcesSearched: [...sourcesSearched],
      results: []
    });
  }

  const bounded = Math.max(1, Math.min(30, Math.floor(Number(limit) || 10)));
  const ranked = retrieveKnowledgeChunks(cleanQuery, chunks, { limit: bounded });
  const results = ranked.results
    .filter(hit => hit.score > 0)
    .map(hit => {
      const meta = metaByChunkId.get(hit.chunkId) || {};
      return Object.freeze({
        chunkId: hit.chunkId,
        score: Number(hit.score.toFixed(4)),
        matchedTerms: hit.matchedTerms,
        excerpt: hit.text.slice(0, 320),
        provenance: Object.freeze({
          origin: meta.origin || "local",
          title: meta.title || "Local record",
          location: meta.location || "",
          pageNumber: meta.pageNumber ?? null,
          slideNumber: meta.slideNumber ?? null,
          sectionName: meta.sectionName ?? null,
          recordedAt: meta.recordedAt ?? null,
          citation: formatCitation(meta)
        })
      });
    });

  return Object.freeze({
    query: cleanQuery,
    totalCandidates: chunks.length,
    sourcesSearched: [...sourcesSearched],
    results
  });
}
