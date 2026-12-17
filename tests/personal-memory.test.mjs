import test from "node:test";
import assert from "node:assert/strict";
import { createPersonalMemory } from "../src/memory/personal-memory.js";
import { createMemoryContextRetriever } from "../src/memory/context-retrieval.js";
import { createConversationEngine } from "../src/ai/conversation-engine.js";
import { mountMemoryDashboard } from "../src/ui/memory-dashboard.js";

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, val) => { data.set(key, String(val)); },
    removeItem: key => { data.delete(key); }
  };
}

function createFakeDom(hostElement) {
  class Node {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.id = "";
      this.type = "";
      this.className = "";
      this.value = "";
      this.textContent = "";
      this.hidden = false;
      this.dataset = {};
      this.attrs = {};
      this.handlers = {};
      this.children = [];
    }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return this.attrs[k] ?? null; }
    addEventListener(type, fn) { (this.handlers[type] ||= []).push(fn); }
    focus() {}
    click() { for (const fn of this.handlers.click || []) fn({ currentTarget: this }); }
    change(val) {
      if (val !== undefined) this.value = val;
      for (const fn of this.handlers.change || []) fn({ currentTarget: this });
    }
    append(...nodes) { for (const n of nodes) if (n) this.children.push(n); }
    appendChild(n) { this.append(n); return n; }
    replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
    findAll(pred) {
      const out = [];
      for (const c of this.children) {
        if (pred(c)) out.push(c);
        if (typeof c.findAll === "function") out.push(...c.findAll(pred));
      }
      return out;
    }
  }
  const host = hostElement || new Node("section");
  host.id = "ultron-telemetry";
  return {
    host,
    createElement: tag => new Node(tag),
    getElementById: id => {
      if (id === "ultron-telemetry") return host;
      return host.findAll(n => n.id === id)[0] || null;
    }
  };
}

test("personal memory supports CRUD, projects, adaptive preferences, export/import, and confirmed clear", () => {
  let time = 1000;
  const storage = memoryStorage();
  const pm = createPersonalMemory({ storage, now: () => ++time });

  const f1 = pm.addFact({ topic: "Study", content: "Prefer visual diagrams before formulas", pinned: true });
  assert.equal(f1.topic, "study");
  assert.equal(f1.pinned, true);

  const edited = pm.updateFact(f1.id, { content: "Prefer diagrams and worked examples", pinned: false });
  assert.equal(edited.content, "Prefer diagrams and worked examples");
  assert.equal(pm.listFacts({ topic: "study" }).length, 1);

  const proj = pm.upsertProject({ name: "ORACLE Windows Host", summary: "Offline tray + WinRT assistant", status: "active" });
  assert.equal(pm.listProjects({ status: "active" }).length, 1);
  pm.upsertProject({ id: proj.id, status: "paused" });
  assert.equal(pm.listProjects({ status: "active" }).length, 0);

  pm.updatePreferences({ language: "hinglish", answerDepth: "deep", explanationStyle: "examples-first" });
  assert.deepEqual(pm.getPreferences(), {
    language: "hinglish",
    answerDepth: "deep",
    explanationStyle: "examples-first",
    responseLength: "balanced",
    humour: "off"
  });

  pm.recordInteractionSignal({ language: "hi", answerDepth: "deep", explanationStyle: "direct", topic: "study" });
  pm.recordInteractionSignal({ language: "hi", answerDepth: "deep", explanationStyle: "direct", topic: "study" });
  pm.recordInteractionSignal({ answerDepth: "deep", explanationStyle: "direct" });
  const suggested = pm.suggestAdaptivePreferences();
  assert.equal(suggested.language, "hinglish");
  assert.equal(suggested.answerDepth, "deep");
  assert.equal(suggested.explanationStyle, "direct");

  const bundle = pm.exportBundle();
  assert.equal(bundle.version, 1);
  assert.equal(bundle.facts.length, 1);
  assert.equal(bundle.projects.length, 1);

  assert.throws(() => pm.clearAll(), /explicit confirmation/);
  pm.clearAll({ confirm: true });
  assert.equal(pm.listFacts().length, 0);
  assert.equal(pm.listProjects().length, 0);

  const restored = pm.importBundle(JSON.stringify(bundle));
  assert.equal(restored.facts.length, 1);
  assert.equal(restored.projects.length, 1);
  assert.equal(pm.deleteFact(f1.id), true);
  assert.equal(pm.deleteProject(proj.id), true);
});

test("memory retriever and conversation engine include personal memory and adaptive preferences", async () => {
  const storage = memoryStorage({
    oracle_notes: JSON.stringify(["Cell biology lecture notes"])
  });
  const pm = createPersonalMemory({ storage, now: () => 5000 });
  pm.addFact({ topic: "biology", content: "Exam on Friday covering cell membrane", pinned: true });
  pm.upsertProject({ name: "Bio Revision", summary: "NCERT chapters 1-4", status: "active" });

  const retriever = createMemoryContextRetriever({ storage, personalMemory: pm, enabled: true });
  const context = retriever.retrieve("cell");
  assert.match(context, /\[Project\] Bio Revision/);
  assert.match(context, /\[Memory:biology\] Exam on Friday/);
  assert.match(context, /\[Notes\] Cell biology/);

  let seenPrefs = null;
  const engine = createConversationEngine();
  engine.setProvider("pref-check", async req => { seenPrefs = req.preferences; return "ok"; });
  await engine.ask("Explain osmosis", {
    preferences: { humour: "low", responseLength: "short", answerDepth: "deep", explanationStyle: "examples-first", language: "hinglish" }
  });
  assert.deepEqual(seenPrefs, {
    humour: "low",
    responseLength: "short",
    answerDepth: "deep",
    explanationStyle: "examples-first",
    language: "hinglish"
  });
});

test("memory dashboard lets users add, edit, pin, delete, configure preferences, add projects, and export JSON", () => {
  const storage = memoryStorage({ oracle_notes: JSON.stringify(["Legacy study note"]) });
  const pm = createPersonalMemory({ storage, now: () => 7000 });
  const dom = createFakeDom();
  const exported = [];
  let confirmFlag = false;

  const dash = mountMemoryDashboard({
    documentRef: dom,
    storage,
    personalMemory: pm,
    confirmAction: () => confirmFlag,
    onExport: (bundle, json) => exported.push({ bundle, json })
  });
  assert.ok(dash);

  const host = dom.host;
  host.findAll(n => n.dataset?.memoryToggle === "true")[0].click();

  host.findAll(n => n.getAttribute("aria-label") === "Personal memory topic")[0].value = "physics";
  host.findAll(n => n.getAttribute("aria-label") === "Personal memory note")[0].value = "Explain vectors visually";
  host.findAll(n => n.tagName === "BUTTON" && n.textContent === "SAVE MEMORY")[0].click();
  assert.equal(pm.listFacts().length, 1);

  const factEdit = host.findAll(n => (n.getAttribute("aria-label") || "").startsWith("Edit memory "))[0];
  factEdit.value = "Explain vectors with free-body diagrams";
  host.findAll(n => n.tagName === "BUTTON" && n.textContent === "UPDATE FACT")[0].click();
  assert.equal(pm.listFacts()[0].content, "Explain vectors with free-body diagrams");

  host.findAll(n => n.getAttribute("aria-label") === "Answer depth")[0].change("deep");
  assert.equal(pm.getPreferences().answerDepth, "deep");

  host.findAll(n => n.getAttribute("aria-label") === "Ongoing project name")[0].value = "Kinematics Prep";
  host.findAll(n => n.tagName === "BUTTON" && n.textContent === "ADD PROJECT")[0].click();
  assert.equal(pm.listProjects().length, 1);

  host.findAll(n => n.tagName === "BUTTON" && n.textContent === "EXPORT MEMORY JSON")[0].click();
  assert.equal(exported.length, 1);
  assert.equal(exported[0].bundle.facts.length, 1);
  assert.equal(exported[0].bundle.projects.length, 1);

  host.findAll(n => n.tagName === "BUTTON" && n.textContent === "CLEAR PERSONAL MEMORY")[0].click();
  assert.equal(pm.listFacts().length, 1);
  confirmFlag = true;
  host.findAll(n => n.tagName === "BUTTON" && n.textContent === "CLEAR PERSONAL MEMORY")[0].click();
  assert.equal(pm.listFacts().length, 0);
  assert.equal(pm.listProjects().length, 0);
});
