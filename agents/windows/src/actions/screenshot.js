import { randomBytes as nodeRandomBytes } from "node:crypto";
import { readdir, stat, unlink } from "node:fs/promises";
import { win32 } from "node:path";
import { spawn as nodeSpawn } from "node:child_process";
import { resolveApprovedPath } from "../security/path-safety.js";
import { ActionError } from "./action-error.js";
import { minimalWindowsEnvironment } from "../util/windows-env.js";

export const POWERSHELL_SCREENSHOT_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
$outputPath = $env:ORACLE_SCREENSHOT_PATH
if ([string]::IsNullOrWhiteSpace($outputPath)) { exit 2 }
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
$bitmap = New-Object System.Drawing.Bitmap($bounds.Width, $bounds.Height)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
try {
  $graphics.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
  $bitmap.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)
} finally {
  $graphics.Dispose()
  $bitmap.Dispose()
}
`;

function spawnPowerShell(spawner, executable, args, env, timeoutMs) {
  return new Promise((resolve, reject) => {
    let child;
    let spawned = false;
    const timer = setTimeout(() => {
      try { child?.kill?.(); } catch {}
      reject(new ActionError("TIMEOUT", "Screenshot capture exceeded its time limit."));
    }, timeoutMs);
    try {
      child = spawner(executable, args, { shell: false, windowsHide: true, stdio: "ignore", env });
    } catch {
      clearTimeout(timer);
      reject(new ActionError("NOT_ALLOWED", "Screenshot capture could not start."));
      return;
    }
    child.once("error", () => {
      clearTimeout(timer);
      reject(new ActionError("NOT_ALLOWED", "Screenshot capture failed to start."));
    });
    child.once("spawn", () => { spawned = true; });
    child.once("close", code => {
      clearTimeout(timer);
      if (!spawned || code !== 0) {
        reject(new ActionError("NOT_ALLOWED", "Screenshot capture did not complete successfully."));
      } else {
        resolve();
      }
    });
  });
}

export function createScreenshotAction({
  spawner = nodeSpawn,
  fs = { readdir, stat, unlink },
  realpath,
  approvedFolders = [],
  screenshotsFolder,
  powershellPath = "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
  timeoutMs = 10_000,
  maxFileBytes = 8 * 1024 * 1024,
  maxCount = 10,
  cleanupOldest = true,
  now = () => new Date(),
  randomBytes = nodeRandomBytes
} = {}) {
  const pathOptions = realpath ? { realpath } : {};
  if (!Number.isInteger(maxCount) || maxCount < 1) throw new Error("maxCount must be a positive integer.");
  if (!Number.isInteger(maxFileBytes) || maxFileBytes < 1) throw new Error("maxFileBytes must be a positive integer.");

  async function takeScreenshot({ approved = false, dryRun = false } = {}) {
    if (approved !== true) throw new ActionError("NOT_ALLOWED", "Screenshot capture requires explicit per-request approval.");
    if (!screenshotsFolder) throw new ActionError("NOT_ALLOWED", "No approved screenshots folder is configured.");

    let folder;
    try { folder = await resolveApprovedPath(screenshotsFolder, approvedFolders, pathOptions); }
    catch { throw new ActionError("NOT_ALLOWED", "The screenshots folder must be inside the approved folders."); }

    const timestamp = now().toISOString().replace(/[:.]/g, "-");
    const suffix = randomBytes(4).toString("hex");
    const outputPath = win32.join(folder, `oracle-screen-${timestamp}-${suffix}.png`);

    if (dryRun) return { dryRun: true, path: outputPath };

    const folderInfo = await fs.stat(folder);
    if (!folderInfo.isDirectory()) throw new ActionError("NOT_ALLOWED", "The screenshots destination is not a folder.");

    const entries = await fs.readdir(folder, { withFileTypes: true });
    const existing = [];
    for (const entry of entries) {
      if (!entry.isFile() || !/^oracle-screen-.*\.png$/i.test(entry.name)) continue;
      const fullPath = win32.join(folder, entry.name);
      const info = await fs.stat(fullPath);
      existing.push({ path: fullPath, modified: info.mtimeMs ?? info.mtime?.getTime?.() ?? 0 });
    }

    if (existing.length >= maxCount) {
      if (!cleanupOldest) throw new ActionError("NOT_ALLOWED", "Screenshot count limit reached; oldest-first cleanup is disabled.");
      existing.sort((a, b) => a.modified - b.modified);
      while (existing.length >= maxCount) {
        const oldest = existing.shift();
        await fs.unlink(oldest.path);
      }
    }

    const encodedScript = Buffer.from(POWERSHELL_SCREENSHOT_SCRIPT, "utf16le").toString("base64");
    const env = minimalWindowsEnvironment(process.env, { ORACLE_SCREENSHOT_PATH: outputPath });
    await spawnPowerShell(spawner, powershellPath, [
      "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass",
      "-EncodedCommand", encodedScript
    ], env, timeoutMs);

    const outputInfo = await fs.stat(outputPath).catch(() => null);
    if (!outputInfo?.isFile?.()) throw new ActionError("NOT_FOUND", "Screenshot output was not created.");
    if (outputInfo.size > maxFileBytes) {
      await fs.unlink(outputPath).catch(() => {});
      throw new ActionError("BLOCKED", "Screenshot exceeds the configured maximum file size.");
    }

    return { path: outputPath };
  }

  return Object.freeze({ takeScreenshot });
}
