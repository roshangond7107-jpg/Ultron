import { copyFile, mkdir, readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const VERSION = "3.10.1";

export async function copyJsZipAssets({
  sourceDir = process.env.JSZIP_DIST_DIR || resolve(ROOT, "node_modules/jszip"),
  targetDir = resolve(ROOT, "vendor/jszip"),
  checkOnly = false
} = {}) {
  const source = resolve(sourceDir);
  const metadata = JSON.parse(await readFile(join(source, "package.json"), "utf8"));
  if (metadata.version !== VERSION) throw new Error(`Expected jszip ${VERSION}; found ${metadata.version || "unknown"}.`);
  const files = ["dist/jszip.min.js", "LICENSE.markdown"];
  if (!checkOnly) await mkdir(targetDir, { recursive: true });
  for (const file of files) {
    const bytes = await readFile(join(source, file));
    const destination = join(targetDir, file.split("/").at(-1));
    if (checkOnly) {
      const existing = await readFile(destination).catch(() => null);
      if (!existing || !existing.equals(bytes)) throw new Error(`Generated JSZip asset is missing or stale: ${destination}`);
    } else {
      await copyFile(join(source, file), destination);
    }
  }
  return { version: VERSION, checked: checkOnly };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await copyJsZipAssets({ checkOnly: process.argv.includes("--check") });
    process.stdout.write(`JSZip ${result.version} assets ${result.checked ? "verified" : "generated"} in vendor/jszip/.\n`);
  } catch (error) {
    process.stderr.write((error.message || "Could not prepare local JSZip assets.") + "\n");
    process.exitCode = 1;
  }
}
