import { copyFile, mkdir, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

async function packageRoot(specifier) {
  let current = dirname(fileURLToPath(import.meta.resolve(specifier)));
  while (!existsSync(join(current, "package.json"))) {
    const parent = dirname(current);
    if (parent === current) throw new Error("Could not locate package root for " + specifier);
    current = parent;
  }
  return current;
}
async function walk(directory) {
  const found = [];
  for (const item of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, item.name);
    if (item.isDirectory()) found.push(...await walk(path));
    else found.push(path);
  }
  return found;
}
async function copyLicenses(root, target, label) {
  const names = await readdir(root);
  const licenses = names.filter(name => /^license([.-]|$)/i.test(name));
  if (!licenses.length) return;
  const folder = join(target, "licenses");
  await mkdir(folder, { recursive: true });
  for (const name of licenses) await copyFile(join(root, name), join(folder, label + "-" + name));
}
const target = resolve("vendor/tesseract");
const coreTarget = join(target, "core");
const langTarget = join(target, "lang");
await mkdir(coreTarget, { recursive: true });
await mkdir(langTarget, { recursive: true });

const tessRoot = await packageRoot("tesseract.js");
await copyFile(join(tessRoot, "dist", "tesseract.min.js"), join(target, "tesseract.min.js"));
await copyFile(join(tessRoot, "dist", "worker.min.js"), join(target, "worker.min.js"));
await copyLicenses(tessRoot, target, "tesseract");

const coreRoot = await packageRoot("tesseract.js-core");
const coreFiles = (await walk(coreRoot)).filter(path => basename(path).startsWith("tesseract-core") && (path.endsWith(".js") || path.endsWith(".wasm")));
if (!coreFiles.length) throw new Error("No Tesseract WASM core files were found.");
for (const path of coreFiles) await copyFile(path, join(coreTarget, basename(path)));
await copyLicenses(coreRoot, target, "tesseract-core");

for (const language of ["eng", "hin"]) {
  const root = await packageRoot("@tesseract.js-data/" + language);
  const trainedData = (await walk(root)).find(path => basename(path) === language + ".traineddata.gz");
  if (!trainedData) throw new Error("Missing local " + language + " traineddata package asset.");
  await copyFile(trainedData, join(langTarget, language + ".traineddata.gz"));
  await copyLicenses(root, target, language);
}
process.stdout.write("Tesseract worker, WASM core, and English/Hindi language data copied into vendor/tesseract/.\n");
