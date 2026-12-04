import test from "node:test";
import assert from "node:assert/strict";
import { createTaskEventHub, isValidTaskProgressEvent } from "../server/task-events.js";

const event = (type, status = "running") => ({ type, status, totalSteps: 2, step: 1, tool: "test.read" });

test("task event hub replays bounded history and delivers live events", () => {
  const hub = createTaskEventHub({ maxEventsPerTask: 2 });
  assert.equal(hub.publish("task-one", event("started")), true);
  assert.equal(hub.publish("task-one", event("step-started")), true);
  const seen = [];
  const subscription = hub.subscribe("task-one", 1, value => seen.push(value));
  assert.ok(subscription);
  assert.deepEqual(seen.map(value => value.id), [2]);
  assert.equal(hub.publish("task-one", event("step-completed")), true);
  assert.deepEqual(seen.map(value => value.id), [2, 3]);
  assert.equal(seen[1].type, "step-completed");
  subscription.unsubscribe();
});

test("task event hub enforces bounded task slots while streams are active", () => {
  const hub = createTaskEventHub({ maxTasks: 1 });
  const subscription = hub.subscribe("task-one", 0, () => {});
  assert.ok(subscription);
  assert.equal(hub.publish("task-two", event("started")), false);
  subscription.unsubscribe();
  assert.equal(hub.publish("task-two", event("started")), true);
});

test("task event validator rejects raw fields, unknown states and invalid bounds", () => {
  assert.equal(isValidTaskProgressEvent(event("step-started")), true);
  assert.equal(isValidTaskProgressEvent({ ...event("started"), input: "secret" }), false);
  assert.equal(isValidTaskProgressEvent({ ...event("started"), status: "unknown" }), false);
  assert.equal(isValidTaskProgressEvent({ ...event("started"), step: 9 }), false);
});
