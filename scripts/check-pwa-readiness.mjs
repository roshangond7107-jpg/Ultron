import { access, readFile } from "node:fs/promises";
import { resolve, relative, isAbsolute, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("../", import.meta.url)));

function localAsset(root, href) {
  const clean = String(href || "").split(/[?#]/, 1)[0];
  if (!clean || clean.startsWith("/") || /^[a-z]+:/i.test(clean)) {
    throw new Error(`PWA asset must be a local relative path: ${href}`);
  }
  const target = resolve(root, clean);
  const rel = relative(root, target);
  if (!rel || rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
    throw new Error(`PWA asset escapes the project root: ${href}`);
  }
  return target;
}

export async function auditPwaReadiness({ root = ROOT, readFileImpl = readFile, accessImpl = access } = {}) {
  const html = await readFileImpl(resolve(root, "index.html"), "utf8");
  const checks = [];
  const add = (id, ok, detail) => checks.push({ id, ok: Boolean(ok), detail });

  const viewport = /<meta\s+name=["']viewport["'][^>]*content=["'][^"']*width=device-width/i.test(html);
  add("viewport", viewport, "The document declares a device-width viewport.");

  const themeColor = /<meta\s+name=["']theme-color["'][^>]*content=["'][^"']+/i.test(html);
  add("theme-color", themeColor, "The document declares a browser theme color.");

  const manifestMatch = html.match(/<link\s+rel=["']manifest["']\s+href=["']([^"']+)["']/i);
  add("manifest-link", Boolean(manifestMatch), "The app links to a web app manifest.");

  let manifest = null;
  if (manifestMatch) {
    try {
      const manifestPath = localAsset(root, manifestMatch[1]);
      manifest = JSON.parse(await readFileImpl(manifestPath, "utf8"));
      add("manifest-json", true, "The linked manifest is valid JSON.");
    } catch (error) {
      add("manifest-json", false, error.message);
    }
  } else {
    add("manifest-json", false, "No linked manifest can be checked.");
  }

  if (manifest) {
    add("manifest-name", typeof manifest.name === "string" && manifest.name.trim().length > 0,
      "The manifest has a non-empty app name.");
    add("manifest-short-name", typeof manifest.short_name === "string" && manifest.short_name.trim().length > 0,
      "The manifest has a non-empty short name.");
    add("manifest-start-url", typeof manifest.start_url === "string" && manifest.start_url.length > 0,
      "The manifest declares a start URL.");
    add("manifest-scope", typeof manifest.scope === "string" && manifest.scope.length > 0,
      "The manifest declares an app scope.");
    add("manifest-display", ["standalone", "fullscreen", "minimal-ui"].includes(manifest.display),
      "The manifest requests an app-like display mode.");
    add("manifest-theme-color", typeof manifest.theme_color === "string" && manifest.theme_color.length > 0,
      "The manifest declares a theme color.");

    const icons = Array.isArray(manifest.icons) ? manifest.icons : [];
    for (const size of ["192x192", "512x512"]) {
      const icon = icons.find(item => String(item?.sizes || "").split(/\s+/).includes(size));
      let exists = false;
      let detail = `A ${size} app icon is declared and exists.`;
      if (icon?.src) {
        try { await accessImpl(localAsset(root, icon.src)); exists = true; }
        catch { detail = `The declared ${size} icon is missing or unreadable.`; }
      } else {
        detail = `The manifest does not declare a ${size} icon.`;
      }
      add(`icon-${size}`, exists, detail);
    }
  }

  let swMatch = html.match(/serviceWorker\.register\(\s*["']([^"']+)["']/);
  if (!swMatch) {
    const moduleMatch = html.match(/<script\\b[^>]*\\bsrc=["']([^"']*service-worker-updates\\.js)["'][^>]*>/i);
    if (moduleMatch) {
      try {
        const registrationModule = await readFileImpl(localAsset(root, moduleMatch[1]), "utf8");
        swMatch = registrationModule.match(/serviceWorker\.register\(\s*["']([^"']+)["']/);
      } catch {}
    }
  }
  add("service-worker-registration", Boolean(swMatch), "The app registers a service worker through its page or update module.");
  if (swMatch) {
    try {
      const sw = await readFileImpl(localAsset(root, swMatch[1]), "utf8");
      add("service-worker-install", /addEventListener\(["']install["']/.test(sw), "The worker installs its app shell.");
      add("service-worker-activate", /addEventListener\(["']activate["']/.test(sw) && /clients\.claim\(\)/.test(sw),
        "The worker claims controlled clients on activation.");
      add("service-worker-offline-fallback", /Offline mode:|not available offline/i.test(sw),
        "The worker has an explicit offline fallback response.");
      add("service-worker-cache", /caches\.open\(/.test(sw) && /addAll\(/.test(sw),
        "The worker precaches the app shell.");
    } catch (error) {
      for (const id of ["service-worker-install", "service-worker-activate", "service-worker-offline-fallback", "service-worker-cache"]) {
        add(id, false, error.message);
      }
    }
  } else {
    for (const id of ["service-worker-install", "service-worker-activate", "service-worker-offline-fallback", "service-worker-cache"]) {
      add(id, false, "No registered worker can be checked.");
    }
  }

  return { ok: checks.every(check => check.ok), passed: checks.filter(check => check.ok).length,
    total: checks.length, checks };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = await auditPwaReadiness();
  for (const check of report.checks) {
    process.stdout.write(`${check.ok ? "PASS" : "FAIL"} ${check.id}: ${check.detail}\\n`);
  }
  process.stdout.write(`PWA readiness: ${report.passed}/${report.total} checks passed.\\n`);
  if (!report.ok) process.exitCode = 1;
}
