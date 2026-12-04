# Project file ownership

This table keeps the two implementation lanes from overwriting each other's work.

| Area | Owner | Working rule |
| --- | --- | --- |
| `server/`, API security, providers and backend integration | ChatGPT-A | Keep server behavior tested and local-first. |
| `src/security/`, `src/core/`, tool registry, command engine backend | ChatGPT-A | Define interfaces and permissions; request UI changes through `docs/HANDOFF.md`. |
| `src/agents/`, orchestrator, background agents, sync backend | ChatGPT-A | Use bounded, cancellable, permission-gated work. |
| `agents/windows/`, Android and messaging back ends | ChatGPT-A | Follow platform permissions and avoid admin rights or hidden access. |
| CI, release and merge scripts | ChatGPT-A | Require passing checks and record `docs/LAST-GOOD.md` before merges. |
| `docs/OWNERSHIP.md`, `docs/LAST-GOOD.md`, `docs/HANDOFF.md`, `docs/API-CONTRACT.md` | ChatGPT-A | Maintain ownership, release and interface records. |
| `index.html`, UI, voice/language UI, Study Hub | ChatGPT-B | ChatGPT-A must not edit these files. |
| File/document intelligence and knowledge brain | ChatGPT-B | Backend requests go in `docs/HANDOFF.md`; do not implement in B-owned paths. |
| Communication UI, `docs/STATUS.md`, `docs/BACKLOG.md`, `README.md` | ChatGPT-B | ChatGPT-A may request updates through the handoff log. |

`sw.js` is shared infrastructure. Coordinate any change that affects visible UI or browser behavior through `docs/HANDOFF.md` before editing it.
