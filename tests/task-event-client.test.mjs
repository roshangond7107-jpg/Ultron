import test from "node:test";
import assert from "node:assert/strict";
import { createTaskEventClient } from "../src/agents/task-event-client.js";

test("task event client posts only bounded progress fields in order", async () => {
  const requests = [];
  let releaseFirst;
  const client = createTaskEventClient({
    fetchImpl: (url, options) => {
      requests.push({ url, options, payload: JSON.parse(options.body) });
      if (requests.length === 1) return new Promise(resolve => { releaseFirst = resolve; });
      return Promise.resolve({ ok: true });
    }
  });
  const first = client.append({ taskId: "task-one", eventId: 1, type: "started", status: "running", totalSteps: 1, input: "private", result: "secret" });
  const second = client.append({ taskId: "task-one", eventId: 2, type: "completed", status: "completed", totalSteps: 1, tool: "test.read" });
  await Promise.resolve();
  assert.equal(requests.length, 1);
  releaseFirst({ ok: true });
  await Promise.all([first, second]);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].url, "/api/tasks/task-one/events");
  assert.equal(requests[0].options.credentials, "same-origin");
  assert.deepEqual(requests[0].payload, { type: "started", status: "running", totalSteps: 1 });
  assert.deepEqual(requests[1].payload, { type: "completed", status: "completed", totalSteps: 1, tool: "test.read" });
  assert.equal(JSON.stringify(requests).includes("private"), false);
  assert.equal(JSON.stringify(requests).includes("secret"), false);
});

test("task event client ignores invalid task identifiers and event types", async () => {
  let calls = 0;
  const client = createTaskEventClient({ fetchImpl: async () => { calls += 1; return { ok: true }; } });
  assert.deepEqual(await client.append({ taskId: "../private", type: "started", status: "running" }), { ok: false });
  assert.deepEqual(await client.append({ taskId: "task-one", type: "raw-input", status: "running" }), { ok: false });
  assert.equal(calls, 0);
});
