/**
 * W-037 UI: opt-in encrypted export and read-only verification of an encrypted backup.
 * Never changes stored data. Verification only decrypts and reports counts; restoring
 * is deliberately not automatic. Passphrases are used once and never stored.
 */
import { createVerifiedEncryptedBackup, decryptBackup, MIN_PASSPHRASE_LENGTH } from "../security/encrypted-backup.js";

const INCLUDE_PREFIXES = ["oracle", "ultron"];
const EXCLUDE_PATTERN = /token|secret|password|passphrase|api[-_]?key|pairing/i;

export function collectBackupPayload(storage, now = () => Date.now()) {
  const entries = {};
  const length = Number(storage?.length) || 0;
  for (let i = 0; i < length; i += 1) {
    const key = storage.key(i);
    if (!key || EXCLUDE_PATTERN.test(key)) continue;
    if (!INCLUDE_PREFIXES.some(prefix => key.toLowerCase().startsWith(prefix))) continue;
    const value = storage.getItem(key);
    if (typeof value === "string") entries[key] = value;
  }
  return { app: "ORACLE", exportedAt: now(), entries };
}

export function mountEncryptedBackupPanel({
  mount,
  documentRef = globalThis.document,
  storage = globalThis.localStorage,
  promptPassphrase = message => globalThis.prompt?.(message) ?? "",
  download = (name, text) => {
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const a = documentRef.createElement("a");
    a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  now = () => Date.now()
} = {}) {
  if (!mount || !documentRef) return null;
  if (mount.dataset?.encryptedBackupMounted === "true") return null;
  mount.dataset.encryptedBackupMounted = "true";

  const el = (tag, props = {}) => Object.assign(documentRef.createElement(tag), props);
  const status = el("p", { className: "study-status-msg", textContent: "Optional. Your data stays unencrypted unless you export an encrypted copy." });
  status.setAttribute?.("aria-live", "polite");

  async function ask(message) {
    const value = await promptPassphrase(message);
    if (!value) { status.textContent = "Cancelled. Nothing was changed."; return null; }
    if (value.length < MIN_PASSPHRASE_LENGTH) {
      status.textContent = `Passphrase must be at least ${MIN_PASSPHRASE_LENGTH} characters.`;
      return null;
    }
    return value;
  }

  const exportBtn = el("button", { type: "button", className: "drawer-action", textContent: "Encrypted export" });
  exportBtn.addEventListener("click", async () => {
    const pass = await ask("Choose a passphrase (min 10 characters). If you lose it, the backup cannot be recovered.");
    if (!pass) return;
    const confirmPass = await ask("Type the passphrase again to confirm.");
    if (!confirmPass) return;
    if (confirmPass !== pass) { status.textContent = "Passphrases did not match. Nothing was exported."; return; }
    try {
      status.textContent = "Encrypting and verifying…";
      const payload = collectBackupPayload(storage, now);
      const result = await createVerifiedEncryptedBackup(payload, pass);
      download(`oracle-encrypted-backup-${new Date(now()).toISOString().slice(0, 10)}.json`, result.envelope);
      status.textContent = `Encrypted backup saved and verified (${Object.keys(payload.entries).length} items). Keep your passphrase safe.`;
    } catch (error) {
      status.textContent = error?.message || "Encrypted export failed. Nothing was saved.";
    }
  });

  const fileInput = el("input", { type: "file", accept: "application/json,.json" });
  fileInput.setAttribute?.("aria-label", "Choose an encrypted backup file to verify");
  const verifyBtn = el("button", { type: "button", className: "drawer-action", textContent: "Verify backup file" });
  verifyBtn.addEventListener("click", async () => {
    const file = fileInput.files?.[0];
    if (!file) { status.textContent = "Choose an encrypted backup file first."; return; }
    const pass = await ask("Enter the backup passphrase to verify it (nothing will be restored).");
    if (!pass) return;
    try {
      const payload = await decryptBackup(await file.text(), pass);
      const count = Object.keys(payload?.entries || {}).length;
      status.textContent = `Backup is valid: ${count} items, exported ${new Date(payload?.exportedAt || 0).toISOString().slice(0, 10)}. Nothing was restored or changed.`;
    } catch (error) {
      status.textContent = error?.message || "Could not verify this backup.";
    }
  });

  mount.replaceChildren?.(status, exportBtn, fileInput, verifyBtn);
  if (!mount.replaceChildren) mount.append(status, exportBtn, fileInput, verifyBtn);
  return Object.freeze({ status, exportBtn, verifyBtn, fileInput });
}
