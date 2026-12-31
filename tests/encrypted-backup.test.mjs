import test from "node:test";
import assert from "node:assert/strict";
import {
  encryptBackup, decryptBackup, createVerifiedEncryptedBackup, validatePassphrase,
  ENCRYPTED_BACKUP_FORMAT
} from "../src/security/encrypted-backup.js";

const FAST = { iterations: 100000 };
const data = { notes: ["Revise cells", "हिंदी नोट"], tasks: [{ title: "Pay fees" }], n: 3 };

test("round trip restores the exact payload, including Hindi text", async () => {
  const envelope = await encryptBackup(data, "correct horse battery", FAST);
  assert.equal(JSON.parse(envelope).format, ENCRYPTED_BACKUP_FORMAT);
  assert.deepEqual(await decryptBackup(envelope, "correct horse battery"), data);
});

test("ciphertext never contains plaintext and each export uses a fresh salt and IV", async () => {
  const a = await encryptBackup(data, "correct horse battery", FAST);
  const b = await encryptBackup(data, "correct horse battery", FAST);
  assert.ok(!a.includes("Revise cells"));
  assert.notEqual(JSON.parse(a).salt, JSON.parse(b).salt);
  assert.notEqual(JSON.parse(a).iv, JSON.parse(b).iv);
  assert.notEqual(JSON.parse(a).data, JSON.parse(b).data);
});

test("wrong passphrase and tampered data fail with a generic error and no partial output", async () => {
  const envelope = await encryptBackup(data, "correct horse battery", FAST);
  await assert.rejects(() => decryptBackup(envelope, "wrong passphrase!!"), /wrong passphrase or damaged/);
  const parsed = JSON.parse(envelope);
  const bytes = Buffer.from(parsed.data, "base64");
  bytes[0] ^= 0xff;
  parsed.data = bytes.toString("base64");
  await assert.rejects(() => decryptBackup(JSON.stringify(parsed), "correct horse battery"), /wrong passphrase or damaged/);
});

test("rejects weak passphrases, foreign files, and unsafe iteration counts", async () => {
  assert.throws(() => validatePassphrase("short"), /at least 10/);
  await assert.rejects(() => encryptBackup(data, "short"), /at least 10/);
  await assert.rejects(() => decryptBackup("not json", "correct horse battery"), /not valid/);
  await assert.rejects(() => decryptBackup(JSON.stringify({ format: "other", version: 1 }), "correct horse battery"), /not a supported/);
  const envelope = JSON.parse(await encryptBackup(data, "correct horse battery", FAST));
  envelope.iterations = 5;
  await assert.rejects(() => decryptBackup(JSON.stringify(envelope), "correct horse battery"), /not valid/);
});

test("verified backup decrypts and compares before it is returned", async () => {
  const result = await createVerifiedEncryptedBackup(data, "correct horse battery", FAST);
  assert.equal(result.verified, true);
  assert.deepEqual(await decryptBackup(result.envelope, "correct horse battery"), data);
});
