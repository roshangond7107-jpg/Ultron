import test from "node:test";
import assert from "node:assert/strict";
import { createProviderConsentStore } from "../src/ai/provider-consent.js";

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key)
  };
}

test("provider consent is off by default and bound to exact model", () => {
  const storage = memoryStorage();
  const consent = createProviderConsentStore({ storage });
  assert.equal(consent.has("openai", "model-a"), false);
  assert.equal(consent.set("openai", "model-a", true), true);
  assert.equal(consent.has("openai", "model-a"), true);
  assert.equal(consent.has("openai", "model-b"), false);
});

test("provider consent survives reload and can be revoked", () => {
  const storage = memoryStorage();
  createProviderConsentStore({ storage }).set("gemini", "gemini-test", true);
  const reloaded = createProviderConsentStore({ storage });
  assert.equal(reloaded.has("gemini", "gemini-test"), true);
  reloaded.set("gemini", "gemini-test", false);
  assert.equal(createProviderConsentStore({ storage }).has("gemini", "gemini-test"), false);
});

test("invalid consent entries and malformed stored data are ignored", () => {
  const storage = memoryStorage({ "oracle:provider-consents": JSON.stringify({
    "bad provider": "model", openai: 42, gemini: "gemini-test"
  }) });
  const consent = createProviderConsentStore({ storage });
  assert.equal(consent.has("bad provider", "model"), false);
  assert.equal(consent.has("openai", "42"), false);
  assert.equal(consent.has("gemini", "gemini-test"), true);
  assert.throws(() => consent.set("openai", "", true), TypeError);
  const broken = createProviderConsentStore({ storage: { getItem: () => "{", setItem() {} } });
  assert.equal(broken.has("gemini", "gemini-test"), false);
});

test("storage failures do not crash provider consent controls", () => {
  const storage = { getItem: () => { throw Error("blocked"); }, setItem: () => { throw Error("blocked"); }, removeItem: () => { throw Error("blocked"); } };
  const consent = createProviderConsentStore({ storage });
  assert.equal(consent.set("openai", "model-a", true), true);
  assert.equal(consent.has("openai", "model-a"), true);
  consent.clear();
  assert.equal(consent.has("openai", "model-a"), false);
});
