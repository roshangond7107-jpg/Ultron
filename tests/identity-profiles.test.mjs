import test from "node:test";
import assert from "node:assert/strict";
import { getIdentityProfile } from "../src/ai/identity-profiles.js";

test("ORACLE and ULTRON have distinct profiles", () => {
  assert.equal(getIdentityProfile("ORACLE").id, "ORACLE");
  assert.equal(getIdentityProfile("ULTRON").id, "ULTRON");
  assert.notEqual(getIdentityProfile("ORACLE").tone, getIdentityProfile("ULTRON").tone);
});

test("unknown mode safely falls back to ORACLE", () => {
  assert.equal(getIdentityProfile("unknown").id, "ORACLE");
});
