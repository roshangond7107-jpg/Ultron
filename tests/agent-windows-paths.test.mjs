import test from "node:test";
import assert from "node:assert/strict";
import { parseAppsAllowList, parseApprovedFolders, isBlockedName } from "../agents/windows/src/security/allow-lists.js";
import { isPathWithin, normalizeWindowsPath, resolveApprovedPath } from "../agents/windows/src/security/path-safety.js";

test("apps allow-list parses validated ids, display names and absolute executable paths", () => {
  const apps = parseAppsAllowList(JSON.stringify([{ id: "notepad", displayName: "Notepad", executablePath: "C:/Windows/System32/notepad.exe" }]));
  assert.equal(apps[0].executablePath, "C:\\Windows\\System32\\notepad.exe");
  assert.throws(() => parseAppsAllowList('[{"id":"Bad ID","displayName":"Notepad","executablePath":"C:\\\\Windows\\\\notepad.exe"}]'), /invalid id/);
  assert.throws(() => parseAppsAllowList('[{"id":"a","displayName":"Banking App","executablePath":"C:\\\\Apps\\\\app.exe"}]'), /blocked/);
});

test("approved folders require unique absolute local paths", () => {
  assert.deepEqual(parseApprovedFolders('["C:\\\\Users\\\\Student\\\\Documents"]'), ["C:\\Users\\Student\\Documents"]);
  assert.throws(() => parseApprovedFolders("[]"), /non-empty/);
  assert.throws(() => parseApprovedFolders('["C:\\\\Data","c:\\\\data"]'), /duplicate/);
});

test("normalization resolves traversal and mixed slashes", () => {
  assert.equal(normalizeWindowsPath("C:/Safe/Folder/../Notes"), "C:\\Safe\\Notes");
});

test("UNC, device and drive-relative paths are rejected", () => {
  for (const path of ["\\\\server\\share\\file.txt", "\\\\?\\C:\\Windows", "\\\\.\\C:\\Windows", "C:relative\\file.txt"]) {
    assert.throws(() => normalizeWindowsPath(path), /not allowed|absolute/i);
  }
});

test("path containment is case-insensitive and blocks traversal outside the root", () => {
  assert.equal(isPathWithin("C:\\Users\\Student", "c:/users/student/Documents/a.txt"), true);
  assert.equal(isPathWithin("C:\\Users\\Student", "C:\\Users\\Other\\a.txt"), false);
  assert.equal(isPathWithin("C:\\Safe", "C:\\Safe\\..\\Windows\\secret.txt"), false);
});

test("approved path resolver accepts only contained paths and canonicalizes them", async () => {
  const realpath = async path => path;
  const result = await resolveApprovedPath("C:/Safe/docs/../notes.txt", ["C:\\Safe"], { realpath });
  assert.equal(result, "C:\\Safe\\notes.txt");
  await assert.rejects(resolveApprovedPath("C:\\Windows\\win.ini", ["C:\\Safe"], { realpath }), { code: "NOT_ALLOWED" });
});

test("symlink or junction resolving outside the approved folder is rejected using a test double", async () => {
  const realpath = async path => path.toLowerCase().includes("shortcut")
    ? "C:\\Windows\\System32\\config"
    : path;
  await assert.rejects(
    resolveApprovedPath("C:\\Safe\\shortcut", ["C:\\Safe"], { realpath }),
    { code: "NOT_ALLOWED" }
  );
});

test("blocked names include banking, password manager, authenticator and OTP labels", () => {
  for (const name of ["My Banking App", "Password Manager", "Google Authenticator", "OTP Tool"]) {
    assert.equal(isBlockedName(name), true);
  }
  assert.equal(isBlockedName("Notepad"), false);
});
