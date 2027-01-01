import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  ORACLE_V2_PILLARS,
  resolveAdaptiveVisualState,
  initOracleV2System
} from "../src/ui/shell/v2-system.js";

test("ORACLE V2 exposes all 7 unified architectural pillars", () => {
  assert.equal(ORACLE_V2_PILLARS.length, 7);
  for (const pillar of [
    "living-intelligence",
    "command-deck",
    "dimensional-interface",
    "black-intelligence",
    "neural-universe",
    "adaptive-interface",
    "cinematic-reactor"
  ]) {
    assert.ok(ORACLE_V2_PILLARS.includes(pillar), `missing pillar: ${pillar}`);
  }
});

test("resolveAdaptiveVisualState prioritizes lock and speaking and falls back to idle", () => {
  assert.equal(resolveAdaptiveVisualState({ micState: "listening", locked: true }), "locked");
  assert.equal(resolveAdaptiveVisualState({ micState: "idle", speaking: true }), "speaking");
  assert.equal(resolveAdaptiveVisualState({ micState: "THINKING" }), "thinking");
  assert.equal(resolveAdaptiveVisualState({ micState: "unknown-state" }), "idle");
});

test("initOracleV2System binds data-ov2-state and updates reactively", () => {
  const mic = { dataset: { state: "idle" } };
  const doc = {
    documentElement: {
      dataset: {},
      classList: { contains: () => false }
    },
    getElementById: id => (id === "mic" ? mic : null)
  };
  const sys = initOracleV2System({ documentRef: doc, MutationObserverRef: null });
  assert.equal(doc.documentElement.dataset.ov2System, "v2");
  assert.equal(sys.getState(), "idle");

  sys.setState("speaking");
  assert.equal(doc.documentElement.dataset.ov2State, "speaking");
});

test("index.html loads oracle-v2-unified.css last and sw.js precaches both V2 files", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const sw = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(html, /src\/ui\/oracle-v2-unified\.css/);
  assert.ok(
    html.indexOf("src/ui/oracle-v2-unified.css") > html.indexOf("src/ui/jarvis-hud.css"),
    "oracle-v2-unified.css must load after jarvis-hud.css"
  );
  assert.match(sw, /src\/ui\/oracle-v2-unified\.css/);
  assert.match(sw, /src\/ui\/shell\/v2-system\.js/);
});
