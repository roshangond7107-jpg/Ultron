import { mkdir, copyFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const entry = fileURLToPath(import.meta.resolve("pdfjs-dist/build/pdf.min.mjs"));
const packageRoot = resolve(dirname(entry), "..");
const buildDir = join(packageRoot, "build");
const targetDir = resolve("vendor/pdfjs");
await mkdir(targetDir, { recursive: true });
for (const name of ["pdf.min.mjs", "pdf.worker.min.mjs"]) {
  await copyFile(join(buildDir, name), join(targetDir, name));
}
await copyFile(join(packageRoot, "LICENSE"), join(targetDir, "LICENSE"));
process.stdout.write("PDF.js 4.10.38 and its matching worker are available in vendor/pdfjs/.\\n");
