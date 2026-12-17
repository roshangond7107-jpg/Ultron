const MAX_GRAPH_NODES = 160;
const STOPWORDS = new Set([
  "about", "after", "again", "before", "being", "could", "every", "first", "found",
  "great", "notes", "other", "should", "study", "their", "there", "these", "thing",
  "those", "through", "under", "where", "which", "while", "would", "revise", "revision"
]);

function extractKeywords(text) {
  const words = new Set();
  for (const token of String(text || "").toLowerCase().split(/[^a-z0-9\u0900-\u097f]+/u)) {
    if (token.length >= 5 && !STOPWORDS.has(token)) words.add(token);
    if (words.size >= 16) break;
  }
  return words;
}

function normalizeTagList(tags) {
  if (!Array.isArray(tags)) return [];
  return [...new Set(tags.map(t => String(t || "").trim().toLowerCase()).filter(Boolean))];
}

/**
 * Builds an authentic knowledge graph strictly from stored Study Hub / personal memory records.
 * Represents saved projects as real clusters and never fabricates nodes or speculative connections.
 */
export function buildMemoryUniverseGraph(study, { documents = [], memory = null } = {}) {
  if (!study && !memory) return { nodes: [], edges: [], topics: [] };

  const nodes = [];
  const pushNode = node => {
    if (nodes.length >= MAX_GRAPH_NODES || !node.title) return;
    nodes.push({
      ...node,
      tags: normalizeTagList(node.tags),
      keywords: extractKeywords(`${node.title} ${node.body || ""} ${node.topic || ""}`)
    });
  };

  for (const n of study?.notes?.list?.() || []) {
    const tags = normalizeTagList(n.tags);
    pushNode({
      id: `note:${n.id}`,
      rawId: n.id,
      kind: "note",
      title: String(n.title || "Note"),
      body: String(n.body || ""),
      tags,
      topic: tags[0] || "Notes",
      cluster: tags[0] || "Notes",
      createdAt: Number(n.updatedAt || n.createdAt) || 0
    });
  }

  for (const t of study?.tasks?.list?.() || []) {
    pushNode({
      id: `task:${t.id}`,
      rawId: t.id,
      kind: "task",
      title: String(t.title || "Task"),
      body: `Priority: ${t.priority || "medium"}${t.done ? " · Completed" : " · Open"}`,
      tags: [],
      topic: t.planId ? "Exam Plan" : "Tasks",
      cluster: t.planId ? "Exam Plan" : "Tasks",
      examId: t.examId || null,
      createdAt: Number(t.updatedAt || t.createdAt) || 0
    });
  }

  for (const e of study?.exams?.list?.() || []) {
    pushNode({
      id: `exam:${e.id}`,
      rawId: e.id,
      kind: "exam",
      title: String(e.title || "Exam"),
      body: Number.isFinite(e.date) ? `Exam date: ${new Date(e.date).toLocaleDateString()}` : "",
      tags: [],
      topic: "Exams",
      cluster: "Exams",
      createdAt: Number(e.date || e.createdAt) || 0
    });
  }

  for (const c of study?.flashcards?.list?.() || []) {
    const topic = String(c.topic || "General").trim() || "General";
    pushNode({
      id: `card:${c.id}`,
      rawId: c.id,
      kind: "flashcard",
      title: String(c.front || "Flashcard"),
      body: String(c.back || ""),
      tags: [topic.toLowerCase()],
      topic,
      cluster: topic,
      createdAt: Number(c.updatedAt || c.createdAt) || 0
    });
  }

  for (const m of study?.mistakes?.list?.() || []) {
    const topic = String(m.topic || "General").trim() || "General";
    pushNode({
      id: `mistake:${m.id}`,
      rawId: m.id,
      kind: "mistake",
      title: String(m.question || "Mistake"),
      body: String(m.correctAnswer || ""),
      tags: [topic.toLowerCase()],
      topic,
      cluster: topic,
      createdAt: Number(m.lastReviewedAt || m.createdAt) || 0
    });
  }

  for (const l of study?.lessons?.list?.() || []) {
    pushNode({
      id: `lesson:${l.id}`,
      rawId: l.id,
      kind: "lesson",
      title: String(l.title || "Lesson"),
      body: String(l.content || ""),
      tags: [],
      topic: "Lessons",
      cluster: "Lessons",
      createdAt: Number(l.updatedAt || l.createdAt) || 0
    });
  }

  const seenDocIds = new Set();
  for (const d of documents || []) {
    if (!d?.id) continue;
    seenDocIds.add(d.id);
    pushNode({
      id: `doc:${d.id}`,
      rawId: d.id,
      kind: "document",
      title: String(d.name || "Saved Document"),
      body: String(d.text || "").slice(0, 240),
      tags: [],
      topic: "Documents",
      cluster: "Documents",
      createdAt: Number(d.updatedAt || d.createdAt) || 0
    });
  }
  for (const p of study?.pdf?.list?.() || []) {
    if (seenDocIds.has(p.id)) continue;
    pushNode({
      id: `pdf:${p.id}`,
      rawId: p.id,
      kind: "document",
      title: String(p.name || "PDF"),
      body: `Page ${p.lastPage || 1} of ${p.pageCount || "?"}`,
      tags: [],
      topic: "Documents",
      cluster: "Documents",
      createdAt: Number(p.lastOpenedAt || p.createdAt) || 0
    });
  }

  for (const proj of memory?.projects?.() || []) {
    const clusterName = `Project: ${String(proj.name || "Project").trim()}`;
    pushNode({
      id: `project:${proj.id}`,
      rawId: proj.id,
      kind: "project",
      title: String(proj.name || "Project"),
      body: `Status: ${proj.status || "active"}${proj.summary ? " · " + proj.summary : ""}`,
      tags: [String(proj.name || "").toLowerCase()],
      topic: clusterName,
      cluster: clusterName,
      createdAt: Number(proj.updatedAt || proj.createdAt) || 0
    });
  }

  for (const fact of memory?.facts?.() || []) {
    const topicLabel = String(fact.topic || "Personal").trim() || "Personal";
    pushNode({
      id: `fact:${fact.id}`,
      rawId: fact.id,
      kind: "memory",
      title: String(fact.content || "").slice(0, 80),
      body: String(fact.content || ""),
      tags: [topicLabel.toLowerCase()],
      topic: topicLabel,
      cluster: topicLabel,
      createdAt: Number(fact.updatedAt || fact.createdAt) || 0
    });
  }

  const edges = [];
  const edgeKeys = new Set();
  const addEdge = (a, b, reason) => {
    const key = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push({ source: a.id, target: b.id, reason });
  };

  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    let keywordEdges = 0;
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j];
      if ((a.kind === "task" && b.kind === "exam" && a.examId === b.rawId) ||
          (b.kind === "task" && a.kind === "exam" && b.examId === a.rawId)) {
        addEdge(a, b, "exam plan link");
        continue;
      }
      const sharedTag = a.tags.find(tag => tag !== "general" && b.tags.includes(tag));
      if (sharedTag) {
        addEdge(a, b, `tag: ${sharedTag}`);
        continue;
      }
      if (a.topic && b.topic && a.topic.toLowerCase() === b.topic.toLowerCase() &&
          !["general", "notes", "tasks", "documents", "exams", "lessons"].includes(a.topic.toLowerCase())) {
        addEdge(a, b, `topic: ${a.topic}`);
        continue;
      }
      if (keywordEdges < 3) {
        let sharedWord = null;
        for (const w of a.keywords) {
          if (b.keywords.has(w)) { sharedWord = w; break; }
        }
        if (sharedWord) {
          keywordEdges += 1;
          addEdge(a, b, `term: ${sharedWord}`);
        }
      }
    }
  }

  const topics = [...new Set(nodes.map(n => n.cluster).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  return { nodes, edges, topics };
}

/** Filters graph nodes and keeps only edges where both endpoints remain visible. */
export function filterMemoryUniverse(graph, { query = "", topic = "all", dateRange = "all", now = Date.now() } = {}) {
  const q = String(query || "").trim().toLowerCase();
  const minTime = dateRange === "7d" ? now - 7 * 86400000 : dateRange === "30d" ? now - 30 * 86400000 : 0;

  const visibleNodes = (graph?.nodes || []).filter(node => {
    if (topic !== "all" && node.cluster !== topic) return false;
    if (minTime > 0 && node.createdAt > 0 && node.createdAt < minTime) return false;
    if (q) {
      const hay = `${node.title} ${node.body || ""} ${node.cluster} ${node.tags.join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const visibleIds = new Set(visibleNodes.map(n => n.id));
  const visibleEdges = (graph?.edges || []).filter(e => visibleIds.has(e.source) && visibleIds.has(e.target));
  return { nodes: visibleNodes, edges: visibleEdges, topics: graph?.topics || [] };
}

/** Mounts the interactive Neural Universe workspace inside #universeMount. */
export function mountNeuralUniverse({
  mount,
  study,
  memory = null,
  documentRef = globalThis.document,
  now = Date.now
} = {}) {
  if (!mount || (!study && !memory) || !documentRef) return null;
  if (mount.dataset?.universeMounted === "true") return null;
  mount.dataset.universeMounted = "true";

  const el = (tag, props = {}, children = []) => {
    const node = documentRef.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "dataset" && v && typeof v === "object") Object.assign(node.dataset, v);
      else if (k.startsWith("aria-")) node.setAttribute(k, String(v));
      else node[k] = v;
    }
    for (const child of children) if (child) node.append(child);
    return node;
  };

  const searchIn = el("input", { className: "ui-field", placeholder: "Search stored memories...", "aria-label": "Search Neural Universe" });
  const topicSel = el("select", { className: "ui-field", "aria-label": "Filter universe by topic" });
  const dateSel = el("select", { className: "ui-field", "aria-label": "Filter universe by date" }, [
    el("option", { value: "all", textContent: "All dates" }),
    el("option", { value: "7d", textContent: "Last 7 days" }),
    el("option", { value: "30d", textContent: "Last 30 days" })
  ]);

  let zoom = 1;
  let rotation = 0.25;
  let selectedId = null;
  let cachedDocs = [];
  let projectedCoords = [];

  const summary = el("p", { className: "study-status-msg", "aria-live": "polite" });
  const canvas = el("canvas", { className: "universe-canvas", width: 440, height: 250 });
  canvas.setAttribute("aria-label", "Neural memory graph visualization");
  const nodeList = el("div", { className: "study-list", "aria-label": "Neural Universe memory nodes" });
  const inspector = el("div", { className: "study-inline-form", "aria-live": "polite" });

  const toolbar = el("div", { className: "study-row" }, [
    el("button", { type: "button", className: "drawer-action", textContent: "ZOOM +", onclick: () => { zoom = Math.min(2.2, zoom + 0.25); render(); } }),
    el("button", { type: "button", className: "drawer-action", textContent: "ZOOM -", onclick: () => { zoom = Math.max(0.6, zoom - 0.25); render(); } }),
    el("button", { type: "button", className: "drawer-action", textContent: "ROTATE", onclick: () => { rotation += 0.45; render(); } }),
    el("button", { type: "button", className: "drawer-action", textContent: "RESET VIEW", onclick: () => { zoom = 1; rotation = 0.25; render(); } }),
    el("button", { type: "button", className: "drawer-action", textContent: "REFRESH", onclick: () => { void loadDocumentsAndRender(); } })
  ]);

  function renderInspector(filtered) {
    inspector.replaceChildren();
    const active = filtered.nodes.find(n => n.id === selectedId) || filtered.nodes[0] || null;
    if (!active) {
      inspector.append(el("p", { textContent: "No matching stored records. Add Study Hub notes, tasks, exams, or saved documents to build your real knowledge graph." }));
      return;
    }
    selectedId = active.id;
    inspector.append(
      el("strong", { textContent: `[${active.kind.toUpperCase()}] ${active.title}` }),
      el("p", { textContent: `Cluster: ${active.cluster}${active.createdAt ? " · " + new Date(active.createdAt).toLocaleDateString() : ""}` })
    );
    if (active.body) inspector.append(el("p", { textContent: active.body.slice(0, 320) }));

    const links = filtered.edges.filter(e => e.source === active.id || e.target === active.id);
    if (links.length) {
      inspector.append(el("small", { textContent: "REAL CONNECTIONS:" }));
      for (const edge of links.slice(0, 8)) {
        const peerId = edge.source === active.id ? edge.target : edge.source;
        const peer = filtered.nodes.find(n => n.id === peerId);
        if (!peer) continue;
        const btn = el("button", { type: "button", className: "drawer-action", textContent: `${peer.title} (${edge.reason})` });
        btn.addEventListener("click", () => { selectedId = peer.id; render(); });
        inspector.append(btn);
      }
    } else {
      inspector.append(el("p", { textContent: "No shared tags, topics, or terms with other visible records." }));
    }
  }

  function drawCanvas(filtered) {
    const ctx = typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
    projectedCoords = [];
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    ctx.clearRect(0, 0, w, h);

    const clusters = [...new Set(filtered.nodes.map(n => n.cluster))];
    const clusterAngle = new Map(clusters.map((c, idx) => [c, (idx / Math.max(1, clusters.length)) * Math.PI * 2 + rotation]));

    const posById = new Map();
    filtered.nodes.forEach((node, index) => {
      const baseTheta = clusterAngle.get(node.cluster) ?? rotation;
      const spread = ((index % 7) - 3) * 0.19;
      const dist = (48 + (index % 5) * 20) * zoom;
      const x = cx + Math.cos(baseTheta + spread) * dist * 1.15;
      const y = cy + Math.sin(baseTheta + spread) * dist * 0.72;
      posById.set(node.id, { x, y, node });
      projectedCoords.push({ x, y, node });
    });

    ctx.lineWidth = 1;
    for (const edge of filtered.edges) {
      const a = posById.get(edge.source);
      const b = posById.get(edge.target);
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.strokeStyle = a.node.id === selectedId || b.node.id === selectedId
        ? "rgba(56, 226, 255, 0.72)"
        : "rgba(138, 206, 232, 0.22)";
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    for (const { x, y, node } of projectedCoords) {
      const isSelected = node.id === selectedId;
      ctx.beginPath();
      ctx.fillStyle = isSelected ? "#38e2ff" : "#a8d6e4";
      ctx.arc(x, y, isSelected ? 6 : 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function render() {
    const graph = buildMemoryUniverseGraph(study, { documents: cachedDocs, memory });
    const prevTopic = topicSel.value || "all";
    topicSel.replaceChildren(
      el("option", { value: "all", textContent: `All topics (${graph.nodes.length})` }),
      ...graph.topics.map(t => el("option", { value: t, textContent: t }))
    );
    topicSel.value = graph.topics.includes(prevTopic) ? prevTopic : "all";

    const filtered = filterMemoryUniverse(graph, {
      query: searchIn.value,
      topic: topicSel.value,
      dateRange: dateSel.value,
      now: now()
    });

    summary.textContent = `${filtered.nodes.length} real node(s) · ${filtered.edges.length} verified connection(s) · Zoom ${Math.round(zoom * 100)}%`;
    drawCanvas(filtered);
    renderInspector(filtered);

    nodeList.replaceChildren(...filtered.nodes.slice(0, 24).map(node => {
      const row = el("button", {
        type: "button",
        className: "study-row" + (node.id === selectedId ? " is-selected" : ""),
        textContent: `[${node.kind}] ${node.title} · ${node.cluster}`
      });
      row.addEventListener("click", () => { selectedId = node.id; render(); });
      return row;
    }));
  }

  canvas.addEventListener("click", event => {
    if (!projectedCoords.length || typeof canvas.getBoundingClientRect !== "function") return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width ? canvas.width / rect.width : 1;
    const scaleY = rect.height ? canvas.height / rect.height : 1;
    const px = (event.clientX - rect.left) * scaleX;
    const py = (event.clientY - rect.top) * scaleY;
    let best = null;
    let bestDist = 20;
    for (const item of projectedCoords) {
      const d = Math.hypot(item.x - px, item.y - py);
      if (d < bestDist) { bestDist = d; best = item.node; }
    }
    if (best) { selectedId = best.id; render(); }
  });

  async function loadDocumentsAndRender() {
    try {
      const docs = await study.documents?.list?.();
      cachedDocs = Array.isArray(docs) ? docs : [];
    } catch {
      cachedDocs = [];
    }
    render();
  }

  searchIn.addEventListener("input", render);
  topicSel.addEventListener("change", render);
  dateSel.addEventListener("change", render);

  mount.replaceChildren(
    el("div", { className: "study-inline-form" }, [searchIn, topicSel, dateSel, toolbar, summary]),
    canvas,
    inspector,
    nodeList
  );

  render();
  void loadDocumentsAndRender();

  return Object.freeze({ refresh: loadDocumentsAndRender, render });
}
