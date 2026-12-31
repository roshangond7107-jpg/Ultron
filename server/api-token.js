/**
 * A-006 — Per-install local API token storage, rotation, and constant-time verification.
 * Tokens stay under .oracle-local/ (gitignored) and are never printed or exposed to browsers.
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const MIN_TOKEN_LENGTH = 24;
const TOKEN_BYTES = 32;

export function generateInstallToken() {
  return randomBytes(TOKEN_BYTES).toString("hex");
}

function digest(value) {
  return createHash("sha256").update(String(value), "utf8").digest();
}

export function verifyApiToken(provided, expected) {
  if (typeof provided !== "string" || typeof expected !== "string") return false;
  const cleanExpected = expected.trim();
  const cleanProvided = provided.trim();
  if (cleanExpected.length < MIN_TOKEN_LENGTH || cleanProvided.length < MIN_TOKEN_LENGTH) return false;
  return timingSafeEqual(digest(cleanProvided), digest(cleanExpected));
}

export function extractRequestToken(headers = {}) {
  const auth = typeof headers.authorization === "string" ? headers.authorization.trim() : "";
  if (/^bearer\s+/i.test(auth)) return auth.replace(/^bearer\s+/i, "").trim();
  const headerToken = typeof headers["x-oracle-token"] === "string" ? headers["x-oracle-token"].trim() : "";
  return headerToken || "";
}

async function assertNotSymlink(targetPath) {
  try {
    const stat = await fs.promises.lstat(targetPath);
    if (stat.isSymbolicLink()) throw new Error("Refusing to read or write symlinked API token path.");
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
}

export async function loadOrCreateInstallToken({ tokenPath } = {}) {
  if (typeof tokenPath !== "string" || !tokenPath.trim()) {
    throw new TypeError("A local tokenPath is required.");
  }
  const resolved = path.resolve(tokenPath);
  const dir = path.dirname(resolved);
  await fs.promises.mkdir(dir, { recursive: true, mode: 0o700 });
  await assertNotSymlink(resolved);
  try {
    const existing = (await fs.promises.readFile(resolved, "utf8")).trim();
    if (existing.length >= MIN_TOKEN_LENGTH) return existing;
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  const fresh = generateInstallToken();
  await fs.promises.writeFile(resolved, fresh + "\n", { encoding: "utf8", mode: 0o600 });
  return fresh;
}

export async function rotateInstallToken({ tokenPath } = {}) {
  if (typeof tokenPath !== "string" || !tokenPath.trim()) {
    throw new TypeError("A local tokenPath is required.");
  }
  const resolved = path.resolve(tokenPath);
  await fs.promises.mkdir(path.dirname(resolved), { recursive: true, mode: 0o700 });
  await assertNotSymlink(resolved);
  const fresh = generateInstallToken();
  await fs.promises.writeFile(resolved, fresh + "\n", { encoding: "utf8", mode: 0o600 });
  return fresh;
}
