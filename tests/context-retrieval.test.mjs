import test from "node:test";
import assert from "node:assert/strict";
import { createMemoryContextRetriever } from "../src/memory/context-retrieval.js";

function storageOf(data) {
  const map = new Map(Object.entries(data));
  return { getItem: key => map.get(key) ?? null };
}

test("memory context is disabled by default and opt-in", () => {
  const storage = storageOf({ oracle_notes: JSON.stringify(["Biology revision"]) });
  const retriever = createMemoryContextRetriever({ storage });
  assert.equal(retriever.retrieve("biology"), "");
  retriever.enable();
  assert.match(retriever.retrieve("biology"), /Biology revision/);
  retriever.disable();
  assert.equal(retriever.retrieve("biology"), "");
});

test("retrieval is bounded and returns only matching records", () => {
  const storage = storageOf({ oracle_notes: JSON.stringify(["Biology chapter", "Physics chapter"]) });
  const retriever = createMemoryContextRetriever({ storage, enabled: true, maxItems: 1, maxChars: 100 });
  assert.match(retriever.retrieve("physics"), /Physics/);
  assert.equal(retriever.retrieve("chemistry"), "");
});
