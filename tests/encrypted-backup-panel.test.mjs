import test from "node:test";
import assert from "node:assert/strict";
import { collectBackupPayload, mountEncryptedBackupPanel } from "../src/ui/encrypted-backup-panel.js";
import { decryptBackup } from "../src/security/encrypted-backup.js";

function fakeStorage(obj) {
  const keys = Object.keys(obj);
  return { length: keys.length, key: i => keys[i], getItem: k => obj[k] ?? null };
}

function fakeDom() {
  class Node {
    constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.dataset = {}; this.handlers = {}; this.textContent = ""; }
    setAttribute() {}
    addEventListener(t, fn) { (this.handlers[t] ||= []).push(fn); }
    async click() { for (const fn of this.handlers.click || []) await fn(); }
    replaceChildren(...n) { this.children = n; }
    append(...n) { this.children.push(...n); }
  }
  return { createElement: t => new Node(t), Node };
}

test("payload includes only ORACLE keys and never tokens or secrets", () => {
  const payload = collectBackupPayload(fakeStorage({
    oracle: "{}", oracle_notes: "[1]", "ultron:conversation": "[]",
    oracle_api_key: "x", windows_pairing_token: "y", other_site_key: "z", ultron_secret: "s"
  }), () => 1);
  assert.deepEqual(Object.keys(payload.entries).sort(), ["oracle", "oracle_notes", "ultron:conversation"]);
});

test("encrypted export requires matching passphrases, downloads ciphertext only, and does not touch storage", async () => {
  const dom = fakeDom();
  const mount = new dom.Node("div");
  const store = { oracle_notes: JSON.stringify(["Secret plan"]) };
  const answers = ["a-long-passphrase", "a-long-passphrase"];
  let saved = null;
  const panel = mountEncryptedBackupPanel({
    mount, documentRef: dom, storage: fakeStorage(store),
    promptPassphrase: () => answers.shift(),
    download: (name, text) => { saved = { name, text }; }
  });
  await panel.exportBtn.click();
  assert.match(saved.name, /^oracle-encrypted-backup-\d{4}-\d{2}-\d{2}\.json$/);
  assert.ok(!saved.text.includes("Secret plan"));
  const restored = await decryptBackup(saved.text, "a-long-passphrase");
  assert.equal(restored.entries.oracle_notes, store.oracle_notes);
  assert.match(panel.status.textContent, /saved and verified/);
});

test("mismatched or short passphrases export nothing", async () => {
  const dom = fakeDom();
  const mount = new dom.Node("div");
  let saved = false;
  const answers = ["a-long-passphrase", "different-passphrase"];
  const panel = mountEncryptedBackupPanel({
    mount, documentRef: dom, storage: fakeStorage({ oracle: "{}" }),
    promptPassphrase: () => answers.shift(), download: () => { saved = true; }
  });
  await panel.exportBtn.click();
  assert.equal(saved, false);
  assert.match(panel.status.textContent, /did not match/);
  const short = mountEncryptedBackupPanel({
    mount: new dom.Node("div"), documentRef: dom, storage: fakeStorage({}),
    promptPassphrase: () => "short", download: () => { saved = true; }
  });
  await short.exportBtn.click();
  assert.equal(saved, false);
});

test("verify reports counts read-only and rejects a wrong passphrase", async () => {
  const dom = fakeDom();
  const { encryptBackup } = await import("../src/security/encrypted-backup.js");
  const envelope = await encryptBackup({ exportedAt: 0, entries: { a: "1", b: "2" } }, "a-long-passphrase", { iterations: 100000 });
  const panel = mountEncryptedBackupPanel({
    mount: new dom.Node("div"), documentRef: dom, storage: fakeStorage({}),
    promptPassphrase: () => "a-long-passphrase"
  });
  panel.fileInput.files = [{ text: async () => envelope }];
  await panel.verifyBtn.click();
  assert.match(panel.status.textContent, /valid: 2 items/);
  assert.match(panel.status.textContent, /Nothing was restored/);
  const wrong = mountEncryptedBackupPanel({
    mount: new dom.Node("div"), documentRef: dom, storage: fakeStorage({}),
    promptPassphrase: () => "wrong-passphrase!"
  });
  wrong.fileInput.files = [{ text: async () => envelope }];
  await wrong.verifyBtn.click();
  assert.match(wrong.status.textContent, /wrong passphrase or damaged/);
});
