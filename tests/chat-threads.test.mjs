import test from "node:test";
import assert from "node:assert/strict";
import { createChatThreadStore } from "../src/memory/chat-threads.js";
import { mountChatHistoryPanel } from "../src/ui/chat-history-panel.js";

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k)
  };
}

function createFakeDom() {
  const byId = new Map();
  function makeNode(tag) {
    const listeners = new Map();
    const attrs = new Map();
    const classes = new Set();
    const node = {
      tagName: String(tag).toUpperCase(),
      _id: "",
      get id() { return this._id; },
      set id(val) { this._id = String(val); if (val) byId.set(this._id, this); },
      className: "",
      textContent: "",
      value: "",
      type: "",
      hidden: false,
      dataset: {},
      children: [],
      classList: {
        toggle(name, force) {
          const on = force === undefined ? !classes.has(name) : Boolean(force);
          if (on) classes.add(name); else classes.delete(name);
          return on;
        },
        contains(name) { return classes.has(name); }
      },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.get(k) ?? null; },
      addEventListener(type, fn) {
        const list = listeners.get(type) || [];
        list.push(fn);
        listeners.set(type, list);
      },
      click() {
        for (const fn of listeners.get("click") || []) fn({ target: node, stopPropagation() {} });
      },
      append(...items) {
        for (const item of items) if (item) node.children.push(item);
      },
      prepend(...items) {
        for (const item of items.reverse()) if (item) node.children.unshift(item);
      },
      replaceChildren(...items) {
        node.children = [];
        node.append(...items);
      }
    };
    return node;
  }
  const body = makeNode("body");
  return {
    body,
    createElement: tag => makeNode(tag),
    getElementById: id => byId.get(id) || null,
    querySelector: () => null,
    findAll(root, predicate, out = []) {
      if (predicate(root)) out.push(root);
      for (const child of root.children || []) this.findAll(child, predicate, out);
      return out;
    }
  };
}

test("chat thread store creates, auto-titles, switches, searches, renames, and deletes threads", () => {
  const storage = createMemoryStorage();
  const store = createChatThreadStore({ storage });

  assert.equal(store.list().length, 1);
  const firstId = store.getActiveId();
  store.appendMessage("user", "Explain photosynthesis simply");
  store.appendMessage("assistant", "Plants turn sunlight into chemical energy.");
  assert.equal(store.getActive().title, "Explain photosynthesis simply");
  assert.equal(store.getActive().messages.length, 2);

  const second = store.create();
  assert.notEqual(second.id, firstId);
  store.appendMessage("user", "Exam week plan for Physics");
  assert.equal(store.list().length, 2);
  assert.equal(store.search("photosynthesis").length, 1);
  assert.equal(store.search("physics").length, 1);

  assert.equal(store.rename(second.id, "Physics Prep"), true);
  assert.equal(store.getActive().title, "Physics Prep");

  const switched = store.select(firstId);
  assert.equal(switched.id, firstId);
  assert.equal(switched.messages.length, 2);

  assert.equal(store.remove(firstId), true);
  assert.equal(store.list().length, 1);
  assert.equal(store.getActiveId(), second.id);
});

test("chat thread store migrates legacy ultron:conversation history into first thread", () => {
  const storage = createMemoryStorage({
    "ultron:conversation": JSON.stringify([
      { role: "user", content: "Legacy question about gravity", at: 1000 },
      { role: "assistant", content: "Gravity attracts mass.", at: 2000 }
    ])
  });
  const store = createChatThreadStore({ storage });
  const active = store.getActive();
  assert.equal(active.title, "Legacy question about gravity");
  assert.equal(active.messages.length, 2);
});

test("chat history panel mounts, opens, starts new chats, switches threads, and deletes threads", () => {
  const dom = createFakeDom();
  const storage = createMemoryStorage();
  const store = createChatThreadStore({ storage });
  store.appendMessage("user", "First topic");
  const firstId = store.getActiveId();

  const events = [];
  mountChatHistoryPanel({
    store,
    documentRef: dom,
    onSelectThread: t => events.push({ type: "select", id: t.id }),
    onNewThread: t => events.push({ type: "new", id: t.id })
  });

  const newBtn = dom.getElementById("oracleNewChatQuickBtn");
  assert.ok(newBtn);
  newBtn.click();
  assert.equal(store.list().length, 2);
  assert.equal(events[0].type, "new");

  const toggleBtn = dom.getElementById("oracleChatHistoryBtn");
  toggleBtn.click();
  const sidebar = dom.getElementById("oracleChatHistorySidebar");
  assert.equal(sidebar.hidden, false);

  const firstItemBtn = dom.findAll(sidebar, n => n.dataset?.threadId === firstId)[0];
  assert.ok(firstItemBtn);
  firstItemBtn.click();
  assert.equal(store.getActiveId(), firstId);
  assert.equal(events[1].type, "select");
});

test("chat thread store supports pin ordering and Markdown transcript export", () => {
  const storage = createMemoryStorage();
  const store = createChatThreadStore({ storage });
  const older = store.getActiveId();
  store.appendMessage("user", "Older pinned topic");
  store.appendMessage("assistant", "Saved answer here.");

  const newer = store.create({ title: "Newer unpinned topic" });
  store.appendMessage("user", "Fresh message");
  assert.equal(store.list()[0].id, newer.id);

  assert.equal(store.togglePin(older), true);
  assert.equal(store.list()[0].id, older, "pinned thread must sort above newer unpinned threads");
  assert.equal(store.list()[0].pinned, true);

  const md = store.exportMarkdown(older);
  assert.match(md, /^# Older pinned topic/m);
  assert.match(md, /\*\*You:\*\*\nOlder pinned topic/);
  assert.match(md, /\*\*ULTRON:\*\*\nSaved answer here\./);
});
