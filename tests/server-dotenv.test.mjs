import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadLocalEnvFile } from "../server/index.js";

test("loadLocalEnvFile loads valid keys from .env without overriding existing environment variables", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "oracle-env-"));
  const envFile = path.join(dir, ".env");
  fs.writeFileSync(envFile, [
    "# comment line",
    "AI_OLLAMA_MODEL=llama3.2:3b",
    'AI_OLLAMA_BASE="http://127.0.0.1:11434/v1/"',
    "EXISTING_KEY=from-file",
    "bad-key=ignored"
  ].join("\n"), "utf8");

  try {
    const target = { EXISTING_KEY: "from-process" };
    const loaded = loadLocalEnvFile(envFile, target);
    assert.equal(target.AI_OLLAMA_MODEL, "llama3.2:3b");
    assert.equal(target.AI_OLLAMA_BASE, "http://127.0.0.1:11434/v1/");
    assert.equal(target.EXISTING_KEY, "from-process");
    assert.equal(target["bad-key"], undefined);
    assert.deepEqual(Object.keys(loaded).sort(), ["AI_OLLAMA_BASE", "AI_OLLAMA_MODEL"]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("loadLocalEnvFile returns empty object when .env does not exist", () => {
  const target = {};
  const loaded = loadLocalEnvFile(path.join(os.tmpdir(), "non-existent-oracle-env-file"), target);
  assert.deepEqual(loaded, {});
  assert.deepEqual(target, {});
});
