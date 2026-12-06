import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

const pkg = JSON.parse(await read("package.json"));
const lock = JSON.parse(await read("package-lock.json"));
const workflows = {
  "test.yml": await read(".github/workflows/test.yml"),
  "e2e.yml": await read(".github/workflows/e2e.yml"),
  "pages.yml": await read(".github/workflows/pages.yml"),
};

function atLeast(version, minimum) {
  const left = version.split(".").map(Number);
  const right = minimum.split(".").map(Number);
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const a = left[index] ?? 0;
    const b = right[index] ?? 0;
    if (a !== b) return a > b;
  }
  return true;
}

test("the lockfile is committed and matches the root package manifest", () => {
  assert.ok(lock.lockfileVersion >= 2, "expected a modern npm lockfile");
  assert.equal(lock.name, pkg.name);
  assert.equal(lock.version, pkg.version);

  const rootPackage = lock.packages[""];
  assert.ok(rootPackage, "lockfile is missing its root package entry");
  assert.deepEqual(rootPackage.dependencies ?? {}, pkg.dependencies ?? {});
  assert.deepEqual(rootPackage.devDependencies ?? {}, pkg.devDependencies ?? {});
});

test("the dev XML parser is at or above the patched release", () => {
  const declared = pkg.devDependencies["@xmldom/xmldom"];
  const locked = lock.packages["node_modules/@xmldom/xmldom"];
  assert.ok(declared, "package.json must declare @xmldom/xmldom");
  assert.ok(locked?.version, "lockfile must pin @xmldom/xmldom");
  assert.ok(atLeast(locked.version, "0.8.15"), `locked @xmldom/xmldom ${locked.version} is below 0.8.15`);
  assert.equal(declared, locked.version, "package.json and lockfile must agree");
});

test("CI installs the project from the committed lockfile", () => {
  for (const [name, workflow] of Object.entries(workflows)) {
    assert.match(workflow, /npm ci --no-audit --no-fund/, `${name} must install with npm ci`);
    assert.doesNotMatch(
      workflow,
      /run: npm install --no-audit --no-fund/,
      `${name} must not bypass the lockfile for the project install`,
    );
  }
});
