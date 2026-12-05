import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const PDFJS_VERSION = "4.10.38";
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FILES = ["build/pdf.min.mjs", "build/pdf.worker.min.mjs", "LICENSE"];

export async function copyPdfJsAssets({
  sourceDir = process.env.PDFJS_DIST_DIR || resolve(ROOT, "node_modules/pdfjs-dist"),
  targetDir = resolve(ROOT, "vendor/pdfjs", PDFJS_VERSION),
  checkOnly = false
} = {}) {
  const source = resolve(sourceDir);
  const metadata = JSON.parse(await readFile(join(source, "package.json"), "utf8"));
  if (metadata.version !== PDFJS_VERSION) {
    throw new Error(`Expected pdfjs-dist ${PDFJS_VERSION}; found ${metadata.version || "unknown"}.`);
  }

  const outputs = [];
  if (!checkOnly) await mkdir(targetDir, { recursive: true });
  for (const relativePath of FILES) {
    const bytes = await readFile(join(source, relativePath));
    const destination = join(targetDir, relativePath.split("/").at(-1));
    if (checkOnly) {
      const existing = await readFile(destination).catch(() => null);
      if (!existing || !existing.equals(bytes)) {
        throw new Error(`Generated PDF.js asset is missing or stale: ${destination}`);
      }
    } else {
      await writeFile(destination, bytes);
    }
    outputs.push(destination);
  }
  return { version: PDFJS_VERSION, files: outputs, checked: checkOnly };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await copyPdfJsAssets({ checkOnly: process.argv.includes("--check") });
    process.stdout.write(`PDF.js ${result.version} assets ${result.checked ? "verified" : "generated"} in vendor/pdfjs/${result.version}.\\n`);
  } catch (error) {
    process.stderr.write((error.message || "Could not prepare local PDF.js assets.") + "\\n");
    process.exitCode = 1;
  }
}
