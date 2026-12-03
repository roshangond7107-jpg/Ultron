import { readdir, readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SOURCE_DIRECTORY = resolve(dirname(fileURLToPath(import.meta.url)), "../");
const EXEMPT_FILES = new Set(["server.js", "verify-network-usage.js"]);
const FORBIDDEN = [
  { label: "HTTP client module", pattern: /from\s+["']node:http["']|require\(["'](?:node:)?http["']\)/ },
  { label: "HTTPS module", pattern: /from\s+["']node:https["']|require\(["'](?:node:)?https["']\)/ },
  { label: "fetch API", pattern: /(?:globalThis\.)?fetch\s*\(/ },
  { label: "HTTP client request", pattern: /\bhttp\.(?:request|get)\s*\(/ },
  { label: "HTTPS client request", pattern: /\bhttps\.(?:request|get)\s*\(/ }
];

async function collectJavaScript(directory) {
  const found = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) found.push(...await collectJavaScript(path));
    else if (entry.isFile() && entry.name.endsWith(".js") && !EXEMPT_FILES.has(entry.name)) found.push(path);
  }
  return found;
}

export async function verifyNoNetworkClients(sourceDirectory = SOURCE_DIRECTORY) {
  const files = await collectJavaScript(sourceDirectory);
  const violations = [];
  for (const path of files) {
    const source = await readFile(path, "utf8");
    for (const rule of FORBIDDEN) {
      if (rule.pattern.test(source)) violations.push({ file: path, rule: rule.label });
    }
  }
  return { ok: violations.length === 0, filesScanned: files.length, violations };
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1].replaceAll("\\", "/")}`).href) {
  verifyNoNetworkClients().then(result => {
    if (result.ok) {
      process.stdout.write(`OK: checked ${result.filesScanned} helper modules; no outbound network clients found outside server.js.\n`);
    } else {
      for (const item of result.violations) process.stderr.write(`${item.rule}: ${item.file}\n`);
      process.exitCode = 1;
    }
  }).catch(error => {
    process.stderr.write(`Network usage check failed: ${error.message}\n`);
    process.exitCode = 2;
  });
}
