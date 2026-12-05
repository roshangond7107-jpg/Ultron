# Modular foundation (Phase 3)

These framework-free ES modules establish boundaries for future refactoring:

- `core/mode-manager.js`: persistent ORACLE / ULTRON identity state.
- `core/command-contract.js`: the shared command registration and execution boundary; modules register with `{ name, permissionLevel, handler, description }`.
- `security/permissions.js`: local permission decisions; unknown commands ask first and banking, OTP and password actions are blocked.
- `security/audit-log.js`: bounded local command outcome history with view and clear controls.
- `security/offline-gate.js`: network access starts offline and requires the exact `go online` phrase for a temporary grant.
- `memory/memory-store.js`: namespaced local storage adapter.
- `tools/tool-registry.js`: explicit allow-listed tool registration and invocation.
- `runtime/windows-agent-client.js`: session-only authenticated bridge to the loopback Windows helper; the helper separately enforces its pairing token, action allow-list and approval queue.
- `ui/windows-agent-panel.js`: explicit connect/disconnect controls and pending action approval UI.

**Integration status:** Runtime tools register through the command contract. The existing inline command UI remains in place; external links and web lookup are blocked until the explicit temporary online grant. The service worker blocks uncached API requests while offline.

**Not included:** cloud sync, account authentication, or background execution. The optional AI gateway is contacted only during an explicit temporary online grant. PDF text extraction is deferred until a local PDF.js copy is added; the built-in browser viewer remains available.
