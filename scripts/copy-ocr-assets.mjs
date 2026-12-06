import { copyFile, mkdir, readdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OCR_LANGUAGES = ["eng", "hin"];

async function findPackageDir(name, nodeModulesDir) {
  const direct = join(nodeModulesDir, ...name.split("/"));
  if (existsSync(join(direct, "package.json"))) return direct;
  const fallback = dirname(fileURLToPath(import.meta.resolve(name + "/package.json")));
  if (existsSync(join(fallback, "package.json"))) return fallback;
  throw new Error("Could not locate package root for " + name);
}

async function walk(directory) {
  const found = [];
  for (const item of await readdir(directory, { withFileTypes: true })) {
    const full = join(directory, item.name);
    if (item.isDirectory()) found.push(...await walk(full));
    else found.push(full);
  }
  return found;
}

async function syncFile(source, destination, checkOnly) {
  const bytes = await readFile(source);
  if (checkOnly) {
    const existing = await readFile(destination).catch(() => null);
    if (!existing || !existing.equals(bytes)) {
      throw new Error("Generated OCR asset is missing or stale: " + destination);
    }
    return;
  }
  await copyFile(source, destination);
}

async function syncLicenses(rootDir, licenseDir, label, checkOnly) {
  const names = (await readdir(rootDir)).filter(name => /^license([.-]|$)/i.test(name)).sort();
  if (!names.length) return;
  if (!checkOnly) await mkdir(licenseDir, { recursive: true });
  for (const name of names) {
    await syncFile(join(rootDir, name), join(licenseDir, label + "-" + name), checkOnly);
  }
}

export async function copyOcrAssets({
  nodeModulesDir = process.env.OCR_NODE_MODULES_DIR || resolve(ROOT, "node_modules"),
  targetDir = resolve(ROOT, "vendor/tesseract"),
  checkOnly = false
} = {}) {
  const coreTarget = join(targetDir, "core");
  const langTarget = join(targetDir, "lang");
  const licenseTarget = join(targetDir, "licenses");
  if (!checkOnly) {
    await mkdir(coreTarget, { recursive: true });
    await mkdir(langTarget, { recursive: true });
  }

  const tessRoot = await findPackageDir("tesseract.js", nodeModulesDir);
  await syncFile(join(tessRoot, "dist", "tesseract.min.js"), join(targetDir, "tesseract.min.js"), checkOnly);
  await syncFile(join(tessRoot, "dist", "worker.min.js"), join(targetDir, "worker.min.js"), checkOnly);
  await syncLicenses(tessRoot, licenseTarget, "tesseract", checkOnly);

  const coreRoot = await findPackageDir("tesseract.js-core", nodeModulesDir);
  const coreFiles = (await walk(coreRoot))
    .filter(path => basename(path).startsWith("tesseract-core") && (path.endsWith(".js") || path.endsWith(".wasm")))
    .sort();
  if (!coreFiles.length) throw new Error("No Tesseract WASM core files were found.");
  for (const file of coreFiles) {
    await syncFile(file, join(coreTarget, basename(file)), checkOnly);
  }
  await syncLicenses(coreRoot, licenseTarget, "tesseract-core", checkOnly);

  for (const language of OCR_LANGUAGES) {
    const langRoot = await findPackageDir("@tesseract.js-data/" + language, nodeModulesDir);
    const trainedData = (await walk(langRoot)).find(path => basename(path) === language + ".traineddata.gz");
    if (!trainedData) throw new Error("Missing local " + language + " traineddata package asset.");
    await syncFile(trainedData, join(langTarget, language + ".traineddata.gz"), checkOnly);
    await syncLicenses(langRoot, licenseTarget, language, checkOnly);
  }

  return { checked: checkOnly, targetDir, languages: OCR_LANGUAGES };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await copyOcrAssets({ checkOnly: process.argv.includes("--check") });
    process.stdout.write(
      `Tesseract worker, WASM core, and English/Hindi language data ${result.checked ? "verified" : "copied"} in vendor/tesseract/.\n`
    );
  } catch (error) {
    process.stderr.write((error?.message || "Could not prepare local OCR assets.") + "\n");
    process.exitCode = 1;
  }
}
