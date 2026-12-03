# Modular foundation (Phase 3)

These framework-free ES modules establish boundaries for future refactoring:

- `core/mode-manager.js`: persistent ORACLE / ULTRON identity state.
- `memory/memory-store.js`: namespaced local storage adapter.
- `tools/tool-registry.js`: explicit allow-listed tool registration and invocation.

**Integration status:** These modules are scaffolding and are not yet wired into the legacy single-file `index.html`. The current application continues to use its existing inline implementation. This is intentional to avoid a risky wholesale rewrite before browser regression testing.

**Not included yet:** cloud sync, account authentication, AI provider calls, agent orchestration, or background execution.
