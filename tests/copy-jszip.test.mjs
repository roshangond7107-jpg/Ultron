import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { copyJsZipAssets } from "../scripts/copy-jszip.mjs";

test("copies only the pinned JSZip browser bundle and license", async () => {
  const root = await mkdtemp(join(tmpdir(), "oracle-jszip-"));
  const source = join(root, "source"), target = join(root, "vendor");
  try {
    await mkdir(join(source, "dist"), { recursive: true });
    await writeFile(join(source, "package.json"), JSON.stringify({ version: "3.10.1" }));
    await writeFile(join(source, "dist", "jszip.min.js"), "window.JSZip = {};");
    await writeFile(join(source, "LICENSE.markdown"), "JSZip license");
    const result = await copyJsZipAssets({ sourceDir: source, targetDir: target });
    assert.equal(result.version, "3.10.1");
    assert.equal(await readFile(join(target, "jszip.min.js"), "utf8"), "window.JSZip = {};");
    assert.equal(await readFile(join(target, "LICENSE.markdown"), "utf8"), "JSZip license");
    assert.deepEqual(await copyJsZipAssets({ sourceDir: source, targetDir: target, checkOnly: true }), { version: "3.10.1", checked: true });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("rejects an unpinned JSZip source version", async () => {
  const root = await mkdtemp(join(tmpdir(), "oracle-jszip-version-"));
  try {
    await writeFile(join(root, "package.json"), JSON.stringify({ version: "4.0.0" }));
    await assert.rejects(copyJsZipAssets({ sourceDir: root, targetDir: join(root, "vendor") }), /Expected jszip 3.10.1/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
