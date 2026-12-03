import test from "node:test";
import assert from "node:assert/strict";
import { createConversationStore } from "../src/memory/conversation-store.js";

function memoryStorage() {
  const data = new Map();
  return {
    getItem: key => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key)
  };
}

test("conversation store appends, lists and clears local messages", () => {
  const store = createConversationStore({ storage: memoryStorage() });
  store.append("user", "Hello");
  store.append("assistant", "Hi there");
  assert.deepEqual(store.list().map(x => [x.role, x.content]), [
    ["user", "Hello"], ["assistant", "Hi there"]
  ]);
  assert.equal(store.clear(), true);
  assert.deepEqual(store.list(), []);
});

test("conversation store enforces role, content and history limit", () => {
  const store = createConversationStore({ storage: memoryStorage(), limit: 2 });
  assert.throws(() => store.append("system", "hidden"));
  assert.throws(() => store.append("user", "  "));
  store.append("user", "one");
  store.append("assistant", "two");
  store.append("user", "three");
  assert.deepEqual(store.list().map(x => x.content), ["two", "three"]);
});
