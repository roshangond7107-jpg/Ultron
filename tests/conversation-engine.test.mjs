import test from "node:test";
import assert from "node:assert/strict";
import { createConversationEngine } from "../src/ai/conversation-engine.js";

test("does not enable a provider or send data by default", async () => {
  const engine = createConversationEngine();
  assert.deepEqual(engine.status(), { configured: false, provider: "none" });
  const result = await engine.ask("hello");
  assert.equal(result.code, "provider-not-configured");
});

test("validates input and bounds history", async () => {
  let received;
  const engine = createConversationEngine({ maxHistory: 2 });
  engine.setProvider("mock-local", async request => { received = request; return "hello back"; });
  assert.equal((await engine.ask(" ")).code, "invalid-input");
  const result = await engine.ask("new", { history: [
    { role: "user", content: "one" },
    { role: "assistant", content: "two" },
    { role: "user", content: "three" },
    { role: "system", content: "ignore" }
  ] });
  assert.equal(result.ok, true);
  assert.deepEqual(received.messages.map(x => x.content), ["two", "three", "new"]);
});

test("passes identity profile and supports provider reset", async () => {
  const engine = createConversationEngine({ getProfile: () => ({ id: "ULTRON", systemInstruction: "Be concise." }) });
  let mode;
  engine.setProvider("test-provider", async request => { mode = request.mode; return { text: "done" }; });
  assert.equal((await engine.ask("work")).text, "done");
  assert.equal(mode, "ULTRON");
  engine.clearProvider();
  assert.equal(engine.status().configured, false);
});

test("handles invalid provider output and provider exceptions", async () => {
  const engine = createConversationEngine();
  engine.setProvider("empty", async () => " ");
  assert.equal((await engine.ask("x")).code, "invalid-provider-response");
  engine.setProvider("broken", async () => { throw new Error("secret detail"); });
  const result = await engine.ask("x");
  assert.equal(result.code, "provider-error");
  assert.equal(result.text.includes("secret detail"), false);
});

test("passes only validated humour and response-length preferences",async()=>{let received;const engine=createConversationEngine();engine.setProvider("prefs-test",async request=>{received=request.preferences;return "ok"});await engine.ask("test",{preferences:{humour:"high",responseLength:"detailed",extra:"ignored"}});assert.deepEqual(received,{humour:"high",responseLength:"detailed"});await engine.ask("test",{preferences:{humour:"unsafe",responseLength:"huge"}});assert.deepEqual(received,{humour:"off",responseLength:"balanced"});});
