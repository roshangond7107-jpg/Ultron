import { ActionError } from "../actions/action-error.js";

export const CAPABILITY_SCOPES = Object.freeze(["apps", "filesystem", "windows", "ui", "screen", "clipboard", "system", "browser", "voice"]);
export const RISK_CLASSES = Object.freeze(["low", "medium", "sensitive"]);

export const WINDOWS_CAPABILITY_CATALOG = Object.freeze({
  listFolder: Object.freeze({ scope: "filesystem", riskClass: "low", reversible: true, readOnly: true }),
  fileInfo: Object.freeze({ scope: "filesystem", riskClass: "low", reversible: true, readOnly: true }),
  searchFiles: Object.freeze({ scope: "filesystem", riskClass: "low", reversible: true, readOnly: true }),
  searchPhotos: Object.freeze({ scope: "filesystem", riskClass: "low", reversible: true, readOnly: true }),
  openFolder: Object.freeze({ scope: "filesystem", riskClass: "low", reversible: true, readOnly: true }),
  openFile: Object.freeze({ scope: "filesystem", riskClass: "medium", reversible: true, readOnly: false }),
  copyFile: Object.freeze({ scope: "filesystem", riskClass: "medium", reversible: true, readOnly: false }),
  moveFile: Object.freeze({ scope: "filesystem", riskClass: "sensitive", reversible: true, readOnly: false }),
  renameFile: Object.freeze({ scope: "filesystem", riskClass: "medium", reversible: true, readOnly: false }),
  undoLastFileOp: Object.freeze({ scope: "filesystem", riskClass: "medium", reversible: false, readOnly: false }),
  openApp: Object.freeze({ scope: "apps", riskClass: "medium", reversible: true, readOnly: false }),
  listWindows: Object.freeze({ scope: "windows", riskClass: "low", reversible: true, readOnly: true }),
  focusWindow: Object.freeze({ scope: "windows", riskClass: "low", reversible: true, readOnly: false }),
  closeWindow: Object.freeze({ scope: "windows", riskClass: "sensitive", reversible: false, readOnly: false }),
  inspectUi: Object.freeze({ scope: "ui", riskClass: "low", reversible: true, readOnly: true }),
  uiClickControl: Object.freeze({ scope: "ui", riskClass: "medium", reversible: false, readOnly: false }),
  sendKeys: Object.freeze({ scope: "ui", riskClass: "sensitive", reversible: false, readOnly: false }),
  mouseAction: Object.freeze({ scope: "ui", riskClass: "sensitive", reversible: false, readOnly: false }),
  takeScreenshot: Object.freeze({ scope: "screen", riskClass: "sensitive", reversible: true, readOnly: true }),
  screenContext: Object.freeze({ scope: "screen", riskClass: "sensitive", reversible: true, readOnly: true }),
  clipboardRead: Object.freeze({ scope: "clipboard", riskClass: "sensitive", reversible: true, readOnly: true }),
  clipboardWrite: Object.freeze({ scope: "clipboard", riskClass: "sensitive", reversible: true, readOnly: false }),
  clipboardClear: Object.freeze({ scope: "clipboard", riskClass: "sensitive", reversible: false, readOnly: false }),
  sendNotification: Object.freeze({ scope: "system", riskClass: "medium", reversible: false, readOnly: false }),
  audioControl: Object.freeze({ scope: "system", riskClass: "medium", reversible: true, readOnly: false }),
  getUserSettings: Object.freeze({ scope: "system", riskClass: "low", reversible: true, readOnly: true }),
  openBrowserUrl: Object.freeze({ scope: "browser", riskClass: "medium", reversible: true, readOnly: false }),
  planBrowserWorkflow: Object.freeze({ scope: "browser", riskClass: "low", reversible: true, readOnly: true }),
  localVoiceStatus: Object.freeze({ scope: "voice", riskClass: "low", reversible: true, readOnly: true }),
  localVoiceControl: Object.freeze({ scope: "voice", riskClass: "medium", reversible: true, readOnly: false }),
  planReleaseUpdate: Object.freeze({ scope: "system", riskClass: "low", reversible: true, readOnly: true })
});

const SCOPE_SET = new Set(CAPABILITY_SCOPES);

/**
 * Typed Windows capability broker with least-privilege scope revocation, risk classes,
 * and fail-closed action validation.
 */
export function createCapabilityBroker({ revokedScopes = [], onAudit = null } = {}) {
  const revoked = new Set();

  function validateScope(scope) {
    if (typeof scope !== "string" || !SCOPE_SET.has(scope)) {
      throw new ActionError("NOT_ALLOWED", "Unsupported Windows capability scope.");
    }
    return scope;
  }

  for (const s of revokedScopes) revoked.add(validateScope(s));

  function describe(action) {
    const entry = Object.prototype.hasOwnProperty.call(WINDOWS_CAPABILITY_CATALOG, action)
      ? WINDOWS_CAPABILITY_CATALOG[action]
      : null;
    if (!entry) return null;
    return Object.freeze({
      action,
      ...entry,
      revoked: revoked.has(entry.scope)
    });
  }

  function assertAllowed(action) {
    const meta = describe(action);
    if (!meta) {
      throw new ActionError("NOT_ALLOWED", "This capability is not registered with the Windows broker.");
    }
    if (meta.revoked) {
      Promise.resolve(onAudit?.({ action, scope: meta.scope, outcome: "scope-revoked" })).catch(() => {});
      throw new ActionError("BLOCKED", `The ${meta.scope} capability scope is currently revoked.`);
    }
    return meta;
  }

  function revokeScope(scope) {
    const valid = validateScope(scope);
    revoked.add(valid);
    Promise.resolve(onAudit?.({ action: "revokeScope", scope: valid, outcome: "revoked" })).catch(() => {});
    return listCapabilities();
  }

  function restoreScope(scope) {
    const valid = validateScope(scope);
    revoked.delete(valid);
    Promise.resolve(onAudit?.({ action: "restoreScope", scope: valid, outcome: "restored" })).catch(() => {});
    return listCapabilities();
  }

  function listCapabilities() {
    return Object.freeze({
      scopes: [...CAPABILITY_SCOPES],
      revokedScopes: [...revoked].sort(),
      capabilities: Object.keys(WINDOWS_CAPABILITY_CATALOG).map(action => describe(action))
    });
  }

  return Object.freeze({
    describe,
    assertAllowed,
    revokeScope,
    restoreScope,
    listCapabilities,
    getRevokedScopes: () => [...revoked].sort()
  });
}
