import test from "node:test";
import assert from "node:assert/strict";
import { createAppServer } from "../server/index.js";

async function withServer(options, run) {
  const server = createAppServer(options);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  try { await run("http://127.0.0.1:" + server.address().port); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

test("provider discovery lists configured models without revealing credentials", async () => {
  const env = {
    AI_OPENAI_API_KEY: "openai-secret", AI_OPENAI_MODEL: "gpt-test",
    AI_GEMINI_API_KEY: "gemini-secret", AI_GEMINI_MODEL: "gemini-test",
    AI_DEFAULT_PROVIDER: "gemini"
  };
  await withServer({ env, fetchImpl: async () => { throw new Error("not used"); } }, async base => {
    const response = await fetch(base + "/api/providers");
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.deepEqual(data.providers.map(provider => provider.id), ["gemini", "openai"]);
    assert.equal(JSON.stringify(data).includes("secret"), false);
  });
});

test("chat endpoint routes by configured task policy without exposing provider secrets", async () => {
  let call;
  const env = {
    AI_OPENAI_API_KEY: "openai-secret", AI_OPENAI_MODEL: "gpt-test",
    AI_GEMINI_API_KEY: "gemini-secret", AI_GEMINI_MODEL: "gemini-test",
    AI_TASK_ROUTES: JSON.stringify({ research: "gemini" })
  };
  const fetchImpl = async (url, options) => {
    call = { url, options };
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "research result" }] } }] }), { status: 200 });
  };
  await withServer({ env, fetchImpl }, async base => {
    const response = await fetch(base + "/api/chat", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "ORACLE", task: "research", messages: [{ role: "user", content: "research this" }] })
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { text: "research result" });
    assert.match(call.url, /models\/gemini-test:generateContent$/);
    assert.equal(call.options.headers["x-goog-api-key"], "gemini-secret");
  });
});

test("chat gateway rejects unsupported vision task labels", async () => {
  const env = { AI_OPENAI_API_KEY: "openai-secret", AI_OPENAI_MODEL: "gpt-test" };
  await withServer({ env, fetchImpl: async () => { throw new Error("unsupported task must not reach provider"); } }, async base => {
    const response = await fetch(base + "/api/chat", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "ORACLE", task: "vision", messages: [{ role: "user", content: "Analyze this image" }] })
    });
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: "Invalid chat request." });
  });
});
