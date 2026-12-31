/**
 * W-037: opt-in encrypted local backup (export / restore with verification).
 * AES-256-GCM with a PBKDF2-SHA256 key derived from a user passphrase (WebCrypto only).
 * Nothing here runs automatically and no existing storage is re-encrypted or changed;
 * the owner explicitly chooses to export, and explicitly restores. A lost passphrase
 * cannot be recovered.
 */
export const ENCRYPTED_BACKUP_FORMAT = "oracle-encrypted-backup";
export const ENCRYPTED_BACKUP_VERSION = 1;
export const PBKDF2_ITERATIONS = 210000;
export const MIN_PASSPHRASE_LENGTH = 10;
export const MAX_PAYLOAD_BYTES = 8 * 1024 * 1024;

const SALT_BYTES = 16;
const IV_BYTES = 12;

function getCrypto(cryptoRef) {
  const c = cryptoRef || globalThis.crypto;
  if (!c?.subtle || typeof c.getRandomValues !== "function") {
    throw new Error("Web Crypto is not available in this environment.");
  }
  return c;
}

function toBase64(bytes) {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function fromBase64(text) {
  if (typeof text !== "string" || !/^[A-Za-z0-9+/]*={0,2}$/.test(text)) {
    throw new Error("Backup contains invalid encoded data.");
  }
  const binary = atob(text);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

export function validatePassphrase(passphrase) {
  if (typeof passphrase !== "string" || passphrase.length < MIN_PASSPHRASE_LENGTH) {
    throw new Error(`Passphrase must be at least ${MIN_PASSPHRASE_LENGTH} characters.`);
  }
  return passphrase;
}

async function deriveKey(passphrase, salt, iterations, cryptoRef) {
  const material = await cryptoRef.subtle.importKey(
    "raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]
  );
  return cryptoRef.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

/** Encrypts a JSON-serialisable payload into a self-describing envelope string. */
export async function encryptBackup(payload, passphrase, { cryptoRef, iterations = PBKDF2_ITERATIONS, now = () => Date.now() } = {}) {
  validatePassphrase(passphrase);
  const c = getCrypto(cryptoRef);
  const plain = new TextEncoder().encode(JSON.stringify(payload ?? null));
  if (plain.byteLength > MAX_PAYLOAD_BYTES) throw new Error("Backup is too large to encrypt.");
  const salt = c.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = c.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKey(passphrase, salt, iterations, c);
  const cipher = new Uint8Array(await c.subtle.encrypt({ name: "AES-GCM", iv }, key, plain));
  return JSON.stringify({
    format: ENCRYPTED_BACKUP_FORMAT,
    version: ENCRYPTED_BACKUP_VERSION,
    kdf: "PBKDF2-SHA256",
    iterations,
    cipher: "AES-256-GCM",
    createdAt: now(),
    salt: toBase64(salt),
    iv: toBase64(iv),
    data: toBase64(cipher)
  });
}

/** Decrypts an envelope. A wrong passphrase or any tampering throws a generic error. */
export async function decryptBackup(envelopeText, passphrase, { cryptoRef } = {}) {
  validatePassphrase(passphrase);
  const c = getCrypto(cryptoRef);
  let envelope;
  try { envelope = JSON.parse(String(envelopeText)); } catch { throw new Error("Backup file is not valid."); }
  if (!envelope || envelope.format !== ENCRYPTED_BACKUP_FORMAT || envelope.version !== ENCRYPTED_BACKUP_VERSION) {
    throw new Error("Backup file is not a supported ORACLE encrypted backup.");
  }
  const iterations = Number(envelope.iterations);
  if (!Number.isInteger(iterations) || iterations < 100000 || iterations > 2000000) {
    throw new Error("Backup file is not valid.");
  }
  const salt = fromBase64(envelope.salt);
  const iv = fromBase64(envelope.iv);
  const data = fromBase64(envelope.data);
  if (salt.length !== SALT_BYTES || iv.length !== IV_BYTES || data.length > MAX_PAYLOAD_BYTES + 64) {
    throw new Error("Backup file is not valid.");
  }
  try {
    const key = await deriveKey(passphrase, salt, iterations, c);
    const plain = await c.subtle.decrypt({ name: "AES-GCM", iv }, key, data);
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    throw new Error("Could not decrypt: wrong passphrase or damaged backup.");
  }
}

/** Encrypts then immediately decrypts and compares, so a bad backup is never saved silently. */
export async function createVerifiedEncryptedBackup(payload, passphrase, options = {}) {
  const envelope = await encryptBackup(payload, passphrase, options);
  const restored = await decryptBackup(envelope, passphrase, options);
  if (JSON.stringify(restored) !== JSON.stringify(payload ?? null)) {
    throw new Error("Encrypted backup verification failed; nothing was saved.");
  }
  return { envelope, verified: true, bytes: envelope.length };
}
