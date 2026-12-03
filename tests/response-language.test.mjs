import test from "node:test";
import assert from "node:assert/strict";
import { createAppServer } from "../server/index.js";

async function withServer(options, run) {
  const server = createAppServer(options);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  try { await run(base); } finally { await new Promise(resolve => server.close(resolve)); }
}

test("gateway applies the selected Hindi response language", async () => {
  let systemPrompt = "";
  const env = { AI_BASE_URL: "https://provider.example/v1/", AI_API_KEY: "test", AI_MODEL: "test" };
  const fetchImpl = async (_url, options) => {
    systemPrompt = JSON.parse(options.body).messages[0].content;
    return new Response(JSON.stringify({ choices: [{ message: { content: "नमस्ते" } }] }), { status: 200 });
  };
  await withServer({ env, fetchImpl }, async base => {
    const response = await fetch(base + "/api/chat", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "ORACLE", language: "hi", messages: [{ role: "user", content: "नमस्ते" }] })
    });
    assert.equal(response.status, 200);
    assert.match(systemPrompt, /natural, clear Hindi using Devanagari/);
  });
});

test("gateway defaults an unknown response language safely to Hinglish", async () => {
  let systemPrompt = "";
  const env = { AI_BASE_URL: "https://provider.example/v1/", AI_API_KEY: "test", AI_MODEL: "test" };
  const fetchImpl = async (_url, options) => {
    systemPrompt = JSON.parse(options.body).messages[0].content;
    return new Response(JSON.stringify({ choices: [{ message: { content: "Theek hai" } }] }), { status: 200 });
  };
  await withServer({ env, fetchImpl }, async base => {
    const response = await fetch(base + "/api/chat", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "ULTRON", language: "unknown", messages: [{ role: "user", content: "Hello" }] })
    });
    assert.equal(response.status, 200);
    assert.match(systemPrompt, /conversational Hinglish/);
  });
});
