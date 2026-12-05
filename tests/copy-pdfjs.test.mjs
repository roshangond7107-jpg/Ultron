import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { copyPdfJsAssets, PDFJS_VERSION } from "../scripts/copy-pdfjs.mjs";

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "oracle-pdfjs-"));
  const sourceDir = join(root, "package");
  const targetDir = join(root, "vendor");
  await mkdir(join(sourceDir, "build"), { recursive: true });
  await writeFile(join(sourceDir, "package.json"), JSON.stringify({ version: PDFJS_VERSION }));
  await writeFile(join(sourceDir, "build", "pdf.min.mjs"), "export const getDocument = () => {};\n");
  await writeFile(join(sourceDir, "build", "pdf.worker.min.mjs"), "/* worker fixture */\n");
  await writeFile(join(sourceDir, "LICENSE"), "Apache License 2.0\n");
  return { root, sourceDir, targetDir };
}

test("PDF.js asset generator copies the pinned browser module, worker and license", async () => {
  const f = await fixture();
  try {
    const result = await copyPdfJsAssets(f);
    assert.equal(result.version, PDFJS_VERSION);
    assert.equal(result.files.length, 3);
    for (const name of ["pdf.min.mjs", "pdf.worker.min.mjs", "LICENSE"]) {
      assert.equal(await readFile(join(f.targetDir, name), "utf8"), await readFile(join(f.sourceDir, name === "LICENSE" ? name : "build/" + name), "utf8"));
    }
  } finally {
    await rm(f.root, { recursive: true, force: true });
  }
});

test("PDF.js asset generator check mode detects missing and stale output", async () => {
  const f = await fixture();
  try {
    await assert.rejects(copyPdfJsAssets({ ...f, checkOnly: true }), /missing or stale/);
    await copyPdfJsAssets(f);
    await copyPdfJsAssets({ ...f, checkOnly: true });
    await writeFile(join(f.targetDir, "pdf.worker.min.mjs"), "tampered");
    await assert.rejects(copyPdfJsAssets({ ...f, checkOnly: true }), /missing or stale/);
  } finally {
    await rm(f.root, { recursive: true, force: true });
  }
});

test("PDF.js asset generator rejects an unexpected package version", async () => {
  const f = await fixture();
  try {
    await writeFile(join(f.sourceDir, "package.json"), JSON.stringify({ version: "0.0.0" }));
    await assert.rejects(copyPdfJsAssets(f), /Expected pdfjs-dist/);
  } finally {
    await rm(f.root, { recursive: true, force: true });
  }
});
