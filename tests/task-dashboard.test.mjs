import test from "node:test";
import assert from "node:assert/strict";
import { mountTaskDashboard } from "../src/ui/shell/task-dashboard.js";

function fakeDom() {
  class Node {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.children = [];
      this.attrs = {};
      this.dataset = {};
      this.handlers = {};
      this.textContent = "";
      this.className = "";
    }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return this.attrs[k] ?? null; }
    addEventListener(k, fn) { (this.handlers[k] ||= []).push(fn); }
    click() { for (const fn of this.handlers.click || []) fn({ currentTarget: this }); }
    append(...nodes) { for (const n of nodes) if (n) this.children.push(n); }
    replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
    findAll(pred) {
      const out = [];
      for (const c of this.children) {
        if (pred(c)) out.push(c);
        out.push(...c.findAll(pred));
      }
      return out;
    }
  }
  return {
    createElement: tag => new Node(tag),
    makeNode: tag => new Node(tag)
  };
}

test("task dashboard renders active tasks, triggers approve/pause/resume/cancel, and clears journal only on confirm", async () => {
  const dom = fakeDom();
  const mount = dom.makeNode("div");
  const calls = [];
  let journal = [{ id: "task-0", status: "completed", step: 1, totalSteps: 1, requiresApproval: false }];
  let tasks = [
    { id: "task-1", status: "waiting-approval", completedSteps: 0, stepCount: 2, pendingApproval: { id: "plan", message: "Approve plan" } },
    { id: "task-2", status: "running", completedSteps: 1, stepCount: 3, pendingApproval: null },
    { id: "task-3", status: "paused", completedSteps: 1, stepCount: 2, pendingApproval: null }
  ];

  const runtime = {
    agents: {
      createPlan: steps => ({ steps }),
      execute: async () => ({})
    },
    tasks: {
      list: () => tasks,
      history: () => journal,
      historyHealth: () => ({ count: journal.length, writable: true, corrupt: false }),
      approve: async id => { calls.push(["approve", id]); },
      deny: async id => { calls.push(["deny", id]); },
      approveStep: async (id, s, ok) => { calls.push(["approveStep", id, s, ok]); },
      pause: id => { calls.push(["pause", id]); },
      resume: id => { calls.push(["resume", id]); },
      cancel: id => { calls.push(["cancel", id]); },
      start: async () => { calls.push(["start"]); },
      clearHistory: () => { journal = []; calls.push(["clearHistory"]); }
    }
  };

  let confirmed = false;
  mountTaskDashboard({ mount, runtime, documentRef: dom, confirmAction: () => confirmed });

  const summary = mount.findAll(n => n.className === "study-status-msg")[0];
  assert.match(summary.textContent, /3 session task\(s\) · Running: 1 · Waiting approval: 1 · Paused: 1/);
  const kpiStats = mount.findAll(n => n.className === "study-stat");
  assert.equal(kpiStats.length, 4, "Task Operations should render 4 KPI stat cards");

  mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "APPROVE STEP")[0].click();
  mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "PAUSE")[0].click();
  mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "RESUME")[0].click();
  mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "CANCEL TASK")[0].click();
  await new Promise(r => setTimeout(r, 10));

  assert.deepEqual(calls.slice(0, 4), [
    ["approve", "task-1"],
    ["pause", "task-2"],
    ["resume", "task-3"],
    ["cancel", "task-1"]
  ]);

  mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "CLEAR TASK HISTORY")[0].click();
  assert.equal(journal.length, 1);

  confirmed = true;
  mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "CLEAR TASK HISTORY")[0].click();
  assert.equal(journal.length, 0);
});

test("task dashboard renders restart recovery notice and acknowledges interrupted tasks", () => {
  const dom = fakeDom();
  const mount = dom.makeNode("div");
  let journal = [{ id: "task-int-9", status: "interrupted", step: 2, totalSteps: 4, requiresApproval: true }];
  const runtime = {
    tasks: {
      list: () => [],
      history: () => journal,
      historyHealth: () => ({ count: journal.length, writable: true, corrupt: false }),
      recoveryReport: () => ({
        interruptedTasks: journal.filter(item => item.status === "interrupted")
      }),
      acknowledgeInterrupted: () => {
        journal = journal.map(item => ({ ...item, status: "cancelled", requiresApproval: false }));
      }
    }
  };
  mountTaskDashboard({ mount, runtime, documentRef: dom });
  const ackBtn = mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "ACKNOWLEDGE INTERRUPTED")[0];
  assert.ok(ackBtn);
  ackBtn.click();
  assert.equal(journal[0].status, "cancelled");
  assert.equal(mount.findAll(n => n.tagName === "BUTTON" && n.textContent === "ACKNOWLEDGE INTERRUPTED").length, 0);
});
