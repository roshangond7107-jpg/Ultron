import test from "node:test";
import assert from "node:assert/strict";
import { createStudyWorkspace } from "../src/study/study-workspace.js";
import {
  detectActivityContext,
  selectAdaptiveIdlePreset,
  mountAdaptiveContextController
} from "../src/ui/shell/context-detector.js";
import {
  buildMemoryUniverseGraph,
  filterMemoryUniverse,
  mountNeuralUniverse
} from "../src/ui/shell/neural-universe.js";

function memoryStorage() {
  const data = new Map();
  return { getItem: k => data.has(k) ? data.get(k) : null, setItem: (k, v) => data.set(k, String(v)) };
}

function fakeDom() {
  class Node {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.children = [];
      this.attrs = {};
      this.dataset = {};
      this.handlers = {};
      this.textContent = "";
      this.value = "";
      this.className = "";
    }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return this.attrs[k] ?? null; }
    addEventListener(k, fn) { (this.handlers[k] ||= []).push(fn); }
    click() { for (const fn of this.handlers.click || []) fn({ currentTarget: this }); }
    append(...nodes) { for (const n of nodes) if (n) this.children.push(n); }
    insertBefore(node, ref) {
      const idx = this.children.indexOf(ref);
      if (idx >= 0) this.children.splice(idx, 0, node);
      else this.children.push(node);
    }
    replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
    querySelector() { return null; }
    findAll(pred) {
      const out = [];
      for (const c of this.children) {
        if (pred(c)) out.push(c);
        out.push(...c.findAll(pred));
      }
      return out;
    }
    getContext() { return null; }
  }
  return {
    documentElement: { dataset: { assistantMode: "oracle" } },
    createElement: tag => new Node(tag),
    makeNode: tag => new Node(tag)
  };
}

test("detectActivityContext and selectAdaptiveIdlePreset adapt cleanly to real context", () => {
  assert.equal(detectActivityContext({ commandText: "revise biology quiz" }), "study");
  assert.equal(detectActivityContext({ commandText: "debug this javascript function" }), "coding");
  assert.equal(detectActivityContext({ commandText: "compare saved pdf sources" }), "research");
  assert.equal(detectActivityContext({ commandText: "list open windows" }), "operations");
  assert.equal(detectActivityContext({ commandText: "", activeTab: "home", idleElapsedMs: 60000 }), "idle");

  assert.equal(selectAdaptiveIdlePreset({ lastNonIdleContext: "research", mode: "oracle" }), "universe");
  assert.equal(selectAdaptiveIdlePreset({ lastNonIdleContext: "operations", mode: "oracle" }), "standby");
  assert.equal(selectAdaptiveIdlePreset({ lastNonIdleContext: "conversation", mode: "ultron" }), "reactor");
  assert.equal(selectAdaptiveIdlePreset({ pinnedPreset: "ambient", mode: "ultron" }), "ambient");
});

test("Adaptive Context controller tracks idle state, pinned idle preset, and never closes active drawer", () => {
  const dom = fakeDom();
  let t = 10000;
  let corePreset = "ambient";
  let statusCtx = "conversation";
  const workspaceClicks = [];
  const host = dom.makeNode("main");

  const controller = mountAdaptiveContextController({
    documentRef: dom,
    host,
    now: () => t,
    idleThresholdMs: 30000,
    livingCore: { setIdlePreset: p => { corePreset = p; } },
    statusLayer: { setContext: c => { statusCtx = c; } },
    onOpenWorkspace: id => workspaceClicks.push(id)
  });

  const studyState = controller.update({ commandText: "start quiz", tab: "universe", markInteraction: true });
  assert.equal(studyState.context, "study");
  assert.equal(statusCtx, "study");

  controller.update({ commandText: "", tab: "home", markInteraction: true });
  const researchState = controller.update({ commandText: "search saved pdf", tab: "home", markInteraction: true });
  assert.equal(researchState.context, "research");

  t += 35000;
  const idleState = controller.update({ commandText: "", tab: "home", markInteraction: false });
  assert.equal(idleState.context, "idle");
  assert.equal(idleState.idlePreset, "universe");
  assert.equal(corePreset, "universe");

  const reactorBtn = controller.element.findAll(n => n.tagName === "BUTTON" && n.textContent === "reactor")[0];
  reactorBtn.click();
  assert.equal(corePreset, "reactor");

  controller.update({ commandText: "revise chemistry", markInteraction: true });
  const openStudyBtn = controller.element.findAll(n => n.tagName === "BUTTON" && n.textContent === "Open Study Hub")[0];
  openStudyBtn.click();
  assert.deepEqual(workspaceClicks, ["study"]);
});

test("Neural Universe builds graph strictly from real Study Hub records and filters accurately", async () => {
  let n = Date.UTC(2026, 11, 5, 10);
  const w = createStudyWorkspace({ storage: memoryStorage(), now: () => n });
  const emptyGraph = buildMemoryUniverseGraph(w);
  assert.equal(emptyGraph.nodes.length, 0);
  assert.equal(emptyGraph.edges.length, 0);

  w.notes.add("Cell Membrane", "Lipid bilayer regulates transport", ["biology"]);
  w.flashcards.add("Cell Membrane function?", "Regulates transport across membrane", "Biology");
  const exam = w.exams.add("NEET Biology", n + 5 * 86400000);
  w.planner.create(exam.id, ["Mitosis"]);

  const graph = buildMemoryUniverseGraph(w, {
    memory: {
      projects: () => [{ id: "p1", name: "Biology", summary: "Membrane transport module", status: "active", updatedAt: n }],
      facts: () => [{ id: "f1", topic: "Biology", content: "Cell Membrane uses selective transport channels", updatedAt: n }]
    }
  });
  assert.equal(graph.nodes.length, 6);
  assert.ok(graph.topics.includes("Project: Biology"));
  assert.ok(graph.edges.some(e => e.reason === "tag: biology"), "shared tag should create a real link");
  assert.ok(graph.edges.some(e => e.reason === "exam plan link"), "exam plan task should link to its exam");

  const filtered = filterMemoryUniverse(graph, { query: "bilayer", topic: "all", dateRange: "all", now: n });
  assert.equal(filtered.nodes.length, 1);
  assert.equal(filtered.edges.length, 0);

  const dom = fakeDom();
  const mount = dom.makeNode("div");
  mountNeuralUniverse({ mount, study: w, documentRef: dom, now: () => n });
  await new Promise(r => setTimeout(r, 10));

  const statusMsg = mount.findAll(el => el.className === "study-status-msg")[0];
  assert.match(statusMsg.textContent, /4 real node\(s\)/);
  assert.match(statusMsg.textContent, /verified connection\(s\)/);

  const filterSelect = mount.findAll(el => el.getAttribute("aria-label") === "Filter universe by topic")[0];
  assert.ok(filterSelect.children.some(opt => opt.value === "Exams"));
});
