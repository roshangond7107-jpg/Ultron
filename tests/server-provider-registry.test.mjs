import test from "node:test";
import assert from "node:assert/strict";
import { createServerProviderRegistry } from "../server/ai-provider-registry.js";

const baseInput = {
  messages: [{ role: "user", content: "hello" }],
  mode: "ORACLE", languageInstruction: "English", preferenceInstruction: "",
  task: "general"
};

test("no provider is enabled without explicit server credentials and model", () => {
  const registry = createServerProviderRegistry({ env: {} });
  assert.equal(registry.hasAny(), false);
  assert.deepEqual(registry.configured(), []);
});

test("supports multiple OpenAI-compatible providers without exposing secrets", async () => {
  const calls = [];
  const env = {
    AI_OPENAI_API_KEY: "secret-openai", AI_OPENAI_MODEL: "model-a",
    AI_GROK_API_KEY: "secret-grok", AI_GROK_MODEL: "model-b"
  };
  const registry = createServerProviderRegistry({
    env,
    fetchImpl: async (url, options) => {
      calls.push({ url, options, body: JSON.parse(options.body) });
      return new Response(JSON.stringify({ choices: [{ message: { content: "ok" } }] }), { status: 200 });
    }
  });
  assert.deepEqual(registry.configured().map(item => item.id), ["openai", "grok"]);
  assert.ok(registry.configured().every(item => !item.tasks.includes("vision")), "text-only adapters must not advertise image understanding");
  assert.equal(JSON.stringify(registry.configured()).includes("secret"), false);
  const result = await registry.complete({ ...baseInput, provider: "grok" });
  assert.equal(result.provider, "grok");
  assert.equal(calls[0].url, "https://api.x.ai/v1/chat/completions");
  assert.equal(calls[0].options.headers.authorization, "Bearer secret-grok");
});

test("supports Anthropic message format", async () => {
  let call;
  const registry = createServerProviderRegistry({
    env: { AI_ANTHROPIC_API_KEY: "anthropic-secret", AI_ANTHROPIC_MODEL: "claude-test" },
    fetchImpl: async (url, options) => {
      call = { url, options, body: JSON.parse(options.body) };
      return new Response(JSON.stringify({ content: [{ type: "text", text: "hello" }] }), { status: 200 });
    }
  });
  const result = await registry.complete(baseInput);
  assert.equal(result.text, "hello");
  assert.equal(call.url, "https://api.anthropic.com/v1/messages");
  assert.equal(call.options.headers["x-api-key"], "anthropic-secret");
  assert.equal(call.body.messages[0].role, "user");
});

test("supports Gemini contents format and task-based provider routing", async () => {
  let call;
  const registry = createServerProviderRegistry({
    env: {
      AI_GEMINI_API_KEY: "gemini-secret", AI_GEMINI_MODEL: "gemini-test",
      AI_ANTHROPIC_API_KEY: "anthropic-secret", AI_ANTHROPIC_MODEL: "claude-test",
      AI_TASK_ROUTES: JSON.stringify({ research: "gemini" })
    },
    fetchImpl: async (url, options) => {
      call = { url, options, body: JSON.parse(options.body) };
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "research answer" }] } }] }), { status: 200 });
    }
  });
  const result = await registry.complete({ ...baseInput, task: "research" });
  assert.equal(result.provider, "gemini");
  assert.match(call.url, /models\/gemini-test:generateContent$/);
  assert.equal(call.options.headers["x-goog-api-key"], "gemini-secret");
  assert.equal(call.body.contents[0].role, "user");
});


test("server rejects unsupported provider tasks even when explicitly routed", async () => {
  let calls = 0;
  const registry = createServerProviderRegistry({
    env: {
      AI_GEMINI_API_KEY: "gemini-secret", AI_GEMINI_MODEL: "gemini-test",
      AI_OPENAI_API_KEY: "openai-secret", AI_OPENAI_MODEL: "openai-test",
      AI_TASK_ROUTES: JSON.stringify({ reasoning: "gemini", research: "openai" })
    },
    fetchImpl: async () => {
      calls += 1;
      return new Response(JSON.stringify({ choices: [{ message: { content: "should not run" } }] }), { status: 200 });
    }
  });
  assert.deepEqual(await registry.complete({ ...baseInput, task: "reasoning" }), { ok: false, code: "provider-not-configured" });
  assert.deepEqual(await registry.complete({ ...baseInput, provider: "openai", task: "research" }), { ok: false, code: "provider-not-configured" });
  assert.equal(calls, 0);
});

test("server rejects unknown task labels before making provider requests", async () => {
  let calls = 0;
  const registry = createServerProviderRegistry({
    env: { AI_OPENAI_API_KEY: "secret", AI_OPENAI_MODEL: "model" },
    fetchImpl: async () => { calls += 1; throw new Error("must not run"); }
  });
  assert.deepEqual(await registry.complete({ ...baseInput, task: "vision" }), { ok: false, code: "provider-not-configured" });
  assert.equal(calls, 0);
});

test("rejects insecure provider endpoints and unknown provider selection", async () => {
  const registry = createServerProviderRegistry({
    env: {
      AI_OPENAI_API_KEY: "key", AI_OPENAI_MODEL: "model", AI_OPENAI_BASE_URL: "http://unsafe.test"
    },
    fetchImpl: async () => { throw new Error("must not be called"); }
  });
  assert.equal(registry.hasAny(), false);
  const legacy = createServerProviderRegistry({ env: {} });
  assert.deepEqual(await legacy.complete({ ...baseInput, provider: "not-configured" }), { ok: false, code: "provider-not-configured" });
});

test("supports loopback-only local Ollama without API keys and rejects remote Ollama hosts", async () => {
  let call = null;
  const local = createServerProviderRegistry({
    env: { AI_OLLAMA_MODEL: "llama3.2:3b" },
    fetchImpl: async (url, options) => {
      call = { url, options, body: JSON.parse(options.body) };
      return new Response(JSON.stringify({ choices: [{ message: { content: "local ollama ok" } }] }), { status: 200 });
    }
  });
  assert.equal(local.hasAny(), true);
  assert.deepEqual(local.configured().map(p => [p.id, p.model]), [["ollama", "llama3.2:3b"]]);
  const res = await local.complete({ ...baseInput, provider: "ollama" });
  assert.equal(res.ok, true);
  assert.equal(res.text, "local ollama ok");
  assert.equal(call.url, "http://127.0.0.1:11434/v1/chat/completions");
  assert.equal(call.options.headers.authorization, undefined);

  const remote = createServerProviderRegistry({
    env: { AI_OLLAMA_MODEL: "llama3.2:3b", AI_OLLAMA_BASE_URL: "http://192.168.1.50:11434/v1/" },
    fetchImpl: async () => { throw new Error("remote ollama must never be called"); }
  });
  assert.equal(remote.hasAny(), false);
  assert.deepEqual(await remote.complete({ ...baseInput, provider: "ollama" }), { ok: false, code: "provider-not-configured" });
});
