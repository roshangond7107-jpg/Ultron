import test from "node:test";
import assert from "node:assert/strict";
import {
  ROUTINE_TEMPLATES,
  createRoutineStore,
  previewRoutine,
  toAgentPlan,
  validateRoutine
} from "../src/agents/routine-builder.js";
import { mountRoutineBuilderPanel } from "../src/ui/routine-builder-panel.js";

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: key => map.delete(key)
  };
}

function createFakeDom() {
  function makeNode(tag) {
    const listeners = new Map();
    const attrs = new Map();
    const node = {
      tagName: String(tag).toUpperCase(),
      className: "",
      textContent: "",
      value: "",
      type: "",
      dataset: {},
      children: [],
      setAttribute(name, value) { attrs.set(name, String(value)); },
      getAttribute(name) { return attrs.get(name) ?? null; },
      addEventListener(type, fn) {
        const list = listeners.get(type) || [];
        list.push(fn);
        listeners.set(type, list);
      },
      click() {
        for (const fn of listeners.get("click") || []) fn({ target: node });
      },
      append(...items) {
        for (const item of items) if (item) node.children.push(item);
      },
      replaceChildren(...items) {
        node.children = [];
        node.append(...items);
      }
    };
    return node;
  }
  return {
    createElement: tag => makeNode(tag),
    findAll(root, predicate, out = []) {
      if (predicate(root)) out.push(root);
      for (const child of root.children || []) this.findAll(child, predicate, out);
      return out;
    }
  };
}

test("B-080 built-in templates include Morning Study and Exam Week with multi-step plans", () => {
  const ids = ROUTINE_TEMPLATES.map(t => t.id);
  assert.deepEqual(ids, ["morning-study", "exam-week"]);
  assert.ok(ROUTINE_TEMPLATES[0].steps.length >= 3);
  assert.ok(ROUTINE_TEMPLATES[1].steps.length >= 4);
});

test("B-079 routine store saves, lists, removes, and recovers from corrupt storage", () => {
  const storage = createMemoryStorage();
  storage.setItem("oracle_routines_v1", "{bad json");
  const store = createRoutineStore({ storage });
  assert.deepEqual(store.list(), []);

  const saved = store.save({
    name: "Evening Recap",
    steps: [
      { title: "Review notes", tool: "study.notes", command: "review notes" },
      { title: "Run 15m focus timer", tool: "study.focus.start", command: "focus 15", requiresApproval: true }
    ]
  });
  assert.equal(saved.name, "Evening Recap");
  assert.equal(saved.steps.length, 2);
  assert.equal(store.list().length, 1);

  assert.throws(() => validateRoutine({ name: "", steps: [] }), /Routine name is required/);
  assert.throws(() => validateRoutine({ name: "Empty", steps: [] }), /at least one step/);

  assert.equal(store.remove(saved.id), true);
  assert.equal(store.list().length, 0);
});

test("B-079 dry-run preview inspects permissions without executing any registered tool handler", () => {
  let executed = 0;
  const fakeToolRegistry = {
    invoke() { executed += 1; },
    permissions: {
      getPermission(tool) {
        if (tool === "study.focus.start") return "ask-first";
        if (tool === "system.shutdown") return "blocked";
        return "safe";
      }
    }
  };

  const preview = previewRoutine({
    name: "Safety Check",
    steps: [
      { title: "Check overview", tool: "study.overview", command: "study overview" },
      { title: "Start timer", tool: "study.focus.start", command: "start focus", requiresApproval: false },
      { title: "Shutdown", tool: "system.shutdown", command: "shutdown" }
    ]
  }, { toolRegistry: fakeToolRegistry });

  assert.equal(executed, 0);
  assert.equal(preview.dryRun, true);
  assert.equal(preview.stepCount, 3);
  assert.equal(preview.approvalStepCount, 1);
  assert.equal(preview.blockedStepCount, 1);
  assert.equal(preview.steps[2].blocked, true);

  const plan = toAgentPlan(ROUTINE_TEMPLATES[0]);
  assert.equal(plan.length, ROUTINE_TEMPLATES[0].steps.length);
  assert.equal(plan[0].tool, "study.overview");
});

test("B-079/B-080 UI panel loads templates, saves custom routines, previews dry-run, and queues without executing", () => {
  const dom = createFakeDom();
  const storage = createMemoryStorage();
  const store = createRoutineStore({ storage });
  const mount = dom.createElement("div");
  const queued = [];

  mountRoutineBuilderPanel({
    mount,
    store,
    documentRef: dom,
    onQueueRoutine: (routine, plan) => queued.push({ routine, plan })
  });

  const morningBtn = dom.findAll(mount, n => n.tagName === "BUTTON" && n.dataset.routineTemplate === "morning-study")[0];
  assert.ok(morningBtn);
  morningBtn.click();
  assert.equal(store.list().length, 1);
  assert.equal(store.list()[0].name, "Morning Study");

  const examBtn = dom.findAll(mount, n => n.tagName === "BUTTON" && n.dataset.routineTemplate === "exam-week")[0];
  examBtn.click();
  assert.equal(store.list().length, 2);

  const previewBtn = dom.findAll(mount, n => n.tagName === "BUTTON" && n.textContent === "DRY-RUN PREVIEW")[0];
  previewBtn.click();
  const previewStrong = dom.findAll(mount, n => n.tagName === "STRONG" && n.textContent.startsWith("DRY-RUN PREVIEW"))[0];
  assert.ok(previewStrong);

  const queueBtn = dom.findAll(mount, n => n.tagName === "BUTTON" && n.textContent === "QUEUE ROUTINE")[0];
  queueBtn.click();
  assert.equal(queued.length, 1);
  assert.ok(queued[0].plan.length >= 3);
});
