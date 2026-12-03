import { mkdir, copyFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const entry = fileURLToPath(import.meta.resolve("pdfjs-dist"));
const buildDir = dirname(entry);
const packageRoot = resolve(buildDir, "..");
const targetDir = resolve("vendor/pdfjs");
await mkdir(targetDir, { recursive: true });
for (const name of ["pdf.min.mjs", "pdf.worker.min.mjs"]) {
  await copyFile(join(buildDir, name), join(targetDir, name));
}
await copyFile(join(packageRoot, "LICENSE"), join(targetDir, "LICENSE"));
const jszipEntry = fileURLToPath(import.meta.resolve("jszip"));
const jszipRoot = resolve(dirname(jszipEntry), "..");
const jszipTarget = resolve("vendor/jszip");
await mkdir(jszipTarget, { recursive: true });
await copyFile(join(jszipRoot, "dist", "jszip.min.js"), join(jszipTarget, "jszip.min.js"));
await copyFile(join(jszipRoot, "LICENSE.markdown"), join(jszipTarget, "LICENSE.markdown"));
process.stdout.write("PDF.js and JSZip local assets are available under vendor/.\\n");
