import test from "node:test";
import assert from "node:assert/strict";
import { createSlidingWindowRateLimiter } from "../server/rate-limit.js";
import { createAppServer } from "../server/index.js";

async function withServer(options, run) {
  const server = createAppServer(options);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  try { await run("http://127.0.0.1:" + address.port); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

test("sliding window rate limiter enforces limits, caps keys, and recovers after window", () => {
  let time = 1_000_000;
  const limiter = createSlidingWindowRateLimiter({
    maxRequests: 2,
    windowMs: 10_000,
    maxKeys: 2,
    now: () => time
  });

  assert.equal(limiter.consume("a").allowed, true);
  assert.equal(limiter.consume("a").allowed, true);
  const blocked = limiter.consume("a");
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);

  assert.equal(limiter.consume("b").allowed, true);
  assert.equal(limiter.consume("c").allowed, true);
  assert.equal(limiter.size(), 2, "distinct key bucket count must remain bounded");

  time += 10_001;
  assert.equal(limiter.consume("a").allowed, true);
});

test("server enforces rate limits with 429 and Retry-After on chat, audit, and task event endpoints", async () => {
  let time = 2_000_000;
  const auditLog = { append: async () => {} };
  await withServer({
    env: {},
    auditLog,
    now: () => time,
    rateLimits: { chat: 1, auditWrite: 1, taskEvents: 1 }
  }, async base => {
    const chat1 = await fetch(base + "/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "ORACLE", messages: [{ role: "user", content: "hi" }] })
    });
    assert.equal(chat1.status, 503);
    const chat2 = await fetch(base + "/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "ORACLE", messages: [{ role: "user", content: "hi" }] })
    });
    assert.equal(chat2.status, 429);
    assert.ok(Number(chat2.headers.get("retry-after")) >= 1);

    const auditPayload = JSON.stringify({ actor: "assistant", tool: "notes.search", argsSummary: "query", result: "completed" });
    const audit1 = await fetch(base + "/api/audit/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: auditPayload
    });
    assert.equal(audit1.status, 201);
    const audit2 = await fetch(base + "/api/audit/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: auditPayload
    });
    assert.equal(audit2.status, 429);

    const taskPayload = JSON.stringify({ type: "started", status: "running", step: 1, totalSteps: 2 });
    const task1 = await fetch(base + "/api/tasks/task-1/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: taskPayload
    });
    assert.equal(task1.status, 202);
    const task2 = await fetch(base + "/api/tasks/task-1/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: taskPayload
    });
    assert.equal(task2.status, 429);

    time += 60_001;
    const chatRecovered = await fetch(base + "/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "ORACLE", messages: [{ role: "user", content: "hi" }] })
    });
    assert.equal(chatRecovered.status, 503);
  });
});
