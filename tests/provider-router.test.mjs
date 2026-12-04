import test from "node:test";
import assert from "node:assert/strict";
import { createProviderRouter, inferProviderTask } from "../src/ai/provider-router.js";

test("providers are unavailable until explicitly consent-enabled", async () => {
  const router = createProviderRouter();
  router.register("local", async () => "offline answer", { enabled: true, consented: false, tasks: ["general"] });
  assert.equal((await router.ask("hello")).code, "provider-not-configured");
  assert.equal(router.list()[0].enabled, false);
  router.setConsent("local", true);
  assert.deepEqual(await router.ask("hello"), { ok: true, code: "ok", provider: "local", text: "offline answer" });
});

test("routes only to providers supporting the requested task", async () => {
  const router = createProviderRouter();
  router.register("reasoner", async () => "reasoned", { enabled: true, consented: true, tasks: ["reasoning"] });
  assert.equal((await router.ask("solve", { task: "coding" })).code, "provider-not-configured");
  assert.equal((await router.ask("solve", { task: "reasoning" })).text, "reasoned");
});

test("does not silently fall back after a provider failure", async () => {
  const router = createProviderRouter({ defaultProvider: "paid" });
  let fallbackCalls = 0;
  router.register("paid", async () => { throw new Error("offline"); }, { enabled: true, consented: true });
  router.register("fallback", async () => { fallbackCalls++; return "fallback"; }, { enabled: true, consented: true });
  assert.equal((await router.ask("hello")).code, "provider-error");
  assert.equal(fallbackCalls, 0);
});

test("validates provider identifiers, task types and input size", async () => {
  const router = createProviderRouter({ maxInputChars: 3 });
  assert.throws(() => router.register("../bad", async () => "x"), /valid provider/);
  assert.throws(() => router.register("ok", async () => "x", { tasks: ["shell"] }), /task capability/);
  assert.throws(() => router.register("image", async () => "x", { tasks: ["vision"] }), /task capability/);
  assert.equal((await router.ask("longer")).code, "invalid-input");
  assert.equal((await router.ask("img", { task: "vision" })).code, "unsupported-task");
});


test("manual and configured routes cannot exceed provider task capabilities", async () => {
  const router = createProviderRouter();
  router.register("general-only", async () => "incorrect capability", { enabled: true, consented: true, tasks: ["general"] });
  router.register("research-capable", async () => "valid research provider", { enabled: true, consented: true, tasks: ["research"] });
  router.configureRouting({ routes: { research: "general-only" } });
  assert.equal((await router.ask("Find latest sources")).provider, "research-capable",
    "an invalid route should be ignored in favour of another capable provider");
  router.select("general-only");
  assert.equal((await router.ask("Find latest sources")).code, "provider-not-configured");
  assert.equal((await router.ask("Hello")).text, "incorrect capability");
});

test("infers task classes for provider selection", () => {
  assert.equal(inferProviderTask("Please debug this JavaScript function"), "coding");
  assert.equal(inferProviderTask("Research latest evidence and sources"), "research");
  assert.equal(inferProviderTask("Explain why this proof works"), "reasoning");
  assert.equal(inferProviderTask("Give me a quick summary"), "fast");
  assert.equal(inferProviderTask("Analyze this image"), "general", "text-only chat must not claim to process an image attachment");
  assert.equal(inferProviderTask("Hello there"), "general");
});

test("uses configured task routes and respects manual provider selection", async () => {
  const router = createProviderRouter();
  router.register("fast", async () => "fast provider", { enabled: true, consented: true, tasks: ["general", "fast"] });
  router.register("research", async () => "research provider", { enabled: true, consented: true, tasks: ["research"] });
  router.configureRouting({ defaultProvider: "fast", routes: { research: "research", coding: "missing" } });
  assert.equal((await router.ask("Find latest sources")).provider, "research");
  assert.equal((await router.ask("Hello there")).provider, "fast");
  router.select("fast");
  assert.equal((await router.ask("Find latest sources")).code, "provider-not-configured");
  assert.equal((await router.ask("Hello there")).provider, "fast");
});
