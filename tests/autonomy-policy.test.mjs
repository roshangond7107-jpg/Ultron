import test from "node:test";
import assert from "node:assert/strict";
import {
  AUTONOMY_PROFILES,
  FRESH_CONFIRMATION_CATEGORIES,
  SENSOR_CHANNELS,
  classifyFreshConfirmation,
  createAutonomyPolicy
} from "../src/security/autonomy-policy.js";

function memoryStorage() {
  const data = new Map();
  return {
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, val) => { data.set(key, String(val)); },
    removeItem: key => { data.delete(key); }
  };
}

test("autonomy profiles allow standing permissions only for reversible low-risk local actions (W-029)", () => {
  const storage = memoryStorage();
  const policy = createAutonomyPolicy({ storage });

  assert.equal(policy.getProfile(), "supervised");
  assert.throws(() => policy.setProfile("unrestricted"), /Autonomy profile/);

  const granted = policy.grantStandingPermission("listFolder", { riskClass: "low", reversible: true });
  assert.deepEqual(granted, ["listFolder"]);

  const allowed = policy.evaluateAction({
    action: "listFolder",
    riskClass: "low",
    reversible: true,
    sensor: "folders"
  });
  assert.equal(allowed.allowed, true);
  assert.equal(allowed.decision, "allow-standing");

  assert.throws(() => policy.grantStandingPermission("openFile", { riskClass: "medium", reversible: true }), /reversible, low-risk/);
  assert.throws(() => policy.grantStandingPermission("undoLastFileOp", { riskClass: "low", reversible: false }), /reversible, low-risk/);

  policy.setProfile("assist");
  const assistCheck = policy.evaluateAction({ action: "listFolder", riskClass: "low", reversible: true });
  assert.equal(assistCheck.allowed, false);
  assert.equal(assistCheck.decision, "ask-first");

  const reloaded = createAutonomyPolicy({ storage });
  assert.equal(reloaded.getProfile(), "assist");
  assert.deepEqual(reloaded.listStandingPermissions(), ["listFolder"]);
});

test("mandatory fresh confirmation blocks standing permissions and requires single-use challenge tokens (W-030)", () => {
  const policy = createAutonomyPolicy({ storage: memoryStorage(), now: () => 10_000, challengeTtlMs: 5_000 });
  policy.setProfile("scoped-autonomous");

  assert.deepEqual(FRESH_CONFIRMATION_CATEGORIES.length, 5);
  assert.equal(classifyFreshConfirmation({ action: "sendNotification" }).required, true);
  assert.equal(classifyFreshConfirmation({ action: "deleteBackup" }).required, true);
  assert.equal(classifyFreshConfirmation({ action: "purchasePlan" }).required, true);
  assert.equal(classifyFreshConfirmation({ action: "publishSite" }).required, true);
  assert.equal(classifyFreshConfirmation({ action: "sendKeys" }).required, true);

  assert.throws(() => policy.grantStandingPermission("sendEmail", { riskClass: "low", reversible: true }), /Fresh confirmation required/);

  const gated = policy.evaluateAction({
    action: "deleteFile",
    riskClass: "low",
    reversible: true,
    destructive: true
  });
  assert.equal(gated.allowed, false);
  assert.equal(gated.decision, "ask-fresh");
  assert.equal(gated.requiresFreshConfirmation, true);
  assert.equal(gated.standingAllowed, false);

  const challenge = policy.issueFreshConfirmation({ action: "deleteFile", preview: "Delete draft.txt" });
  const wrongAction = policy.evaluateAction({ action: "sendEmail", freshToken: challenge.token });
  assert.equal(wrongAction.allowed, false);

  const confirmed = policy.evaluateAction({ action: "deleteFile", destructive: true, freshToken: challenge.token });
  assert.equal(confirmed.allowed, true);
  assert.equal(confirmed.decision, "confirmed-fresh");

  const replay = policy.evaluateAction({ action: "deleteFile", destructive: true, freshToken: challenge.token });
  assert.equal(replay.allowed, false);
  assert.equal(replay.decision, "ask-fresh");
});

test("separate sensor permissions and indicators cover mic, screen, clipboard, folders, browser, and network (W-036)", () => {
  const policy = createAutonomyPolicy({ storage: memoryStorage() });
  assert.deepEqual(SENSOR_CHANNELS, ["microphone", "screen", "clipboard", "folders", "browser", "network"]);

  policy.setSensorPermission("microphone", "allow");
  policy.setSensorActive("microphone", true);
  policy.setSensorPermission("screen", "block");
  policy.setSensorActive("screen", true);

  const indicators = policy.getSensorIndicators();
  assert.equal(indicators.microphone.active, true);
  assert.equal(indicators.screen.blocked, true);
  assert.equal(indicators.screen.active, false);
  assert.equal(indicators.network.blocked, true);

  const blockedScreen = policy.evaluateAction({ action: "inspectUi", riskClass: "low", reversible: true, sensor: "screen" });
  assert.equal(blockedScreen.allowed, false);
  assert.equal(blockedScreen.decision, "blocked");

  policy.blockAllSensors();
  const locked = policy.getSensorIndicators();
  for (const ch of SENSOR_CHANNELS) {
    assert.equal(locked[ch].blocked, true);
    assert.equal(locked[ch].active, false);
  }
  assert.equal(policy.getProfile(), AUTONOMY_PROFILES[0]);
});
