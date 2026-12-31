import test from "node:test";
import assert from "node:assert/strict";
import { createPromptHistory } from "../src/ui/prompt-history.js";

test("prompt history recalls previous prompts with Up/Down and restores draft", () => {
  const history = createPromptHistory({ limit: 3 });
  assert.equal(history.prev(""), null);

  history.record("first prompt");
  history.record("first prompt"); // consecutive duplicates skipped
  history.record("second prompt");
  assert.deepEqual(history.list(), ["first prompt", "second prompt"]);

  assert.equal(history.prev("half typed"), "second prompt");
  assert.equal(history.prev("second prompt"), "first prompt");
  assert.equal(history.prev("first prompt"), "first prompt");
  assert.equal(history.next(), "second prompt");
  assert.equal(history.next(), "half typed");
  assert.equal(history.next(), null);

  history.record("third prompt");
  history.record("fourth prompt");
  assert.deepEqual(history.list(), ["second prompt", "third prompt", "fourth prompt"]);
});
