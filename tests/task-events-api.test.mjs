import test from "node:test";
import assert from "node:assert/strict";
import { createAppServer } from "../server/index.js";

async function withServer(options, run) {
  const server = createAppServer(options);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  try { await run("http://127.0.0.1:" + address.port); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

test("task event API streams allowlisted progress events with SSE and reconnect cursors", async () => {
  await withServer({}, async base => {
    const controller = new AbortController();
    const response = await fetch(base + "/api/tasks/task-demo/events", {
      headers: { accept: "text/event-stream", "last-event-id": "0" }, signal: controller.signal
    });
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /text\/event-stream/);
    const reader = response.body.getReader();
    const intro = await reader.read();
    assert.match(new TextDecoder().decode(intro.value), /connected/);

    const posted = await fetch(base + "/api/tasks/task-demo/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type: "step-started", status: "running", step: 1, totalSteps: 2, tool: "test.read" })
    });
    assert.equal(posted.status, 202);
    let frame = "";
    for (let attempt = 0; attempt < 5 && !frame.includes("data:"); attempt += 1) {
      const result = await reader.read();
      if (result.done) break;
      frame += new TextDecoder().decode(result.value);
    }
    assert.match(frame, /event: task-progress/);
    const payload = JSON.parse(frame.split("data: ")[1].trim());
    assert.equal(payload.taskId, "task-demo");
    assert.equal(payload.id, 1);
    assert.equal(payload.tool, "test.read");
    assert.equal(JSON.stringify(payload).includes("input"), false);
    await reader.cancel();
    controller.abort();
  });
});

test("task event API enforces loopback, same-origin, bounded JSON and allowlisted fields", async () => {
  await withServer({ getClientAddress: () => "203.0.113.7" }, async base => {
    const response = await fetch(base + "/api/tasks/task-demo/events", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ type: "started", status: "running", totalSteps: 1 })
    });
    assert.equal(response.status, 403);
  });

  await withServer({}, async base => {
    const headers = { "content-type": "application/json" };
    const crossOrigin = await fetch(base + "/api/tasks/task-demo/events", {
      method: "POST", headers: { ...headers, origin: "https://outside.example" },
      body: JSON.stringify({ type: "started", status: "running", totalSteps: 1 })
    });
    assert.equal(crossOrigin.status, 403);

    const extra = await fetch(base + "/api/tasks/task-demo/events", {
      method: "POST", headers,
      body: JSON.stringify({ type: "started", status: "running", totalSteps: 1, input: "raw" })
    });
    assert.equal(extra.status, 400);

    const oversized = await fetch(base + "/api/tasks/task-demo/events", {
      method: "POST", headers,
      body: JSON.stringify({ type: "started", status: "running", totalSteps: 1, filler: "x".repeat(5000) })
    });
    assert.equal(oversized.status, 413);

    const badCursor = await fetch(base + "/api/tasks/task-demo/events", {
      headers: { "last-event-id": "-1" }
    });
    assert.equal(badCursor.status, 400);
  });
});
