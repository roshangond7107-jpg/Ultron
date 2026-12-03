import test from "node:test";
import assert from "node:assert/strict";
import { createOnboardingController, ONBOARDING_STEPS } from "../src/ui/onboarding.js";

function memoryStorage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value))
  };
}

test("beginner onboarding contains five clear, ordered steps", () => {
  assert.equal(ONBOARDING_STEPS.length, 5);
  assert.match(ONBOARDING_STEPS[0].title, /Welcome/);
  assert.match(ONBOARDING_STEPS[3].body, /approval/);
  assert.match(ONBOARDING_STEPS[4].body, /offline/);
});

test("wizard advances, moves back and finishes persistently", () => {
  const storage = memoryStorage();
  const controller = createOnboardingController({ getStorage: () => storage });
  assert.equal(controller.state().index, 0);
  assert.equal(controller.next().index, 1);
  assert.equal(controller.back().index, 0);
  for (let i = 0; i < ONBOARDING_STEPS.length; i++) controller.next();
  assert.equal(controller.isComplete(), true);
  assert.equal(controller.state().completed, true);
  const restored = createOnboardingController({ getStorage: () => storage });
  assert.equal(restored.isComplete(), true);
});

test("skip permanently dismisses the first-run walkthrough", () => {
  const storage = memoryStorage();
  const controller = createOnboardingController({ getStorage: () => storage });
  assert.equal(controller.skip().completed, true);
  assert.equal(createOnboardingController({ getStorage: () => storage }).isComplete(), true);
});

test("storage failures do not crash the onboarding controller", () => {
  const controller = createOnboardingController({ getStorage: () => { throw new Error("blocked"); } });
  assert.equal(controller.next().index, 1);
  assert.equal(controller.skip().completed, true);
});
