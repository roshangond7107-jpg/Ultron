import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = (await readFile(new URL("../.github/dependabot.yml", import.meta.url), "utf8")).replaceAll("\r\n", "\n");

function unquote(value) {
  return value.trim().replace(/^["']|["']$/g, "");
}

/** Read the effective settings from the config, ignoring comments and list items. */
function parseDependabot(text) {
  const updates = [];
  let current = null;
  let section = null;
  for (const line of text.split("\n")) {
    const clean = line.trim();
    if (!clean || clean.startsWith("#")) continue;
    const indent = line.length - line.trimStart().length;
    if (/^-\s+package-ecosystem:/.test(clean)) {
      current = { schedule: {} };
      updates.push(current);
      current["package-ecosystem"] = unquote(clean.slice(clean.indexOf(":") + 1));
      section = null;
      continue;
    }
    if (!current) continue;
    const pair = clean.match(/^([A-Za-z][A-Za-z-]*):\s*(.*)$/);
    if (!pair) continue;
    const key = pair[1];
    const value = unquote(pair[2]);
    if (indent === 4) {
      current[key] = value || null;
      section = key === "schedule" || key === "commit-message" ? key : null;
    } else if (indent >= 6 && section) {
      current[section] ||= {};
      current[section][key] = value;
    }
  }
  return updates;
}

const updates = parseDependabot(source);
const npm = updates.find(item => item["package-ecosystem"] === "npm");
const actions = updates.find(item => item["package-ecosystem"] === "github-actions");

test("Dependabot refreshes both npm packages and GitHub Actions on main", () => {
  assert.match(source, /^version: 2$/m, "Dependabot config must declare version 2");
  assert.ok(npm, "npm updates must be configured");
  assert.ok(actions, "GitHub Actions updates must be configured");
  assert.equal(npm.directory, "/");
  assert.equal(actions.directory, "/");
  assert.equal(npm["target-branch"], "main");
  assert.equal(actions["target-branch"], "main");
});

test("each Dependabot update runs weekly with a bounded PR queue", () => {
  for (const item of updates) {
    assert.equal(item.schedule.interval, "weekly", `${item["package-ecosystem"]} must refresh pins weekly`);
    assert.equal(item.schedule.day, "monday");
    assert.equal(Number(item["open-pull-requests-limit"]), 5);
  }
});

test("Dependabot commit prefixes separate dependency bumps from action-pin refreshes", () => {
  assert.equal(npm["commit-message"]?.prefix, "chore(deps)");
  assert.equal(actions["commit-message"]?.prefix, "chore(actions)");
  assert.ok(npm.labels?.includes("dependencies") || /"dependencies"/.test(source));
});
