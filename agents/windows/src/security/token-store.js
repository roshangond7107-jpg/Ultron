import { randomBytes as nodeRandomBytes } from "node:crypto";
import { readFile, writeFile, rename, unlink } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_TOKEN_PATH = resolve(dirname(fileURLToPath(import.meta.url)), "../../pairing-token");

function validateToken(value) {
  const token = String(value ?? "").trim();
  if (!/^[a-f0-9]{64}$/i.test(token)) {
    throw new Error("The pairing-token file is invalid. Delete it and restart the helper to create a new token.");
  }
  return token;
}

export async function loadOrCreateToken({
  path = DEFAULT_TOKEN_PATH,
  fs = { readFile, writeFile },
  randomBytes = nodeRandomBytes
} = {}) {
  try {
    return validateToken(await fs.readFile(path, "utf8"));
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }

  const token = randomBytes(32).toString("hex");
  try {
    await fs.writeFile(path, token, { encoding: "utf8", flag: "wx", mode: 0o600 });
    return token;
  } catch (error) {
    if (error?.code !== "EEXIST") throw error;
    return validateToken(await fs.readFile(path, "utf8"));
  }
}

export async function rotateStoredToken({
  path = DEFAULT_TOKEN_PATH,
  fs = { writeFile, rename, unlink },
  randomBytes = nodeRandomBytes
} = {}) {
  const token = randomBytes(32).toString("hex");
  const suffix = randomBytes(8).toString("hex");
  const temporaryPath = `${path}.${suffix}.tmp`;

  try {
    await fs.writeFile(temporaryPath, token, { encoding: "utf8", flag: "wx", mode: 0o600 });
    await fs.rename(temporaryPath, path);
  } catch (error) {
    try { await fs.unlink(temporaryPath); } catch {}
    throw new Error(`Could not rotate the pairing token: ${error.message}`);
  }

  return token;
}
