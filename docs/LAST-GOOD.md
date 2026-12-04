# Last known-good main commit

- Commit: `df4ee43fa6cec909d8902af900974e1e7a33ada5`
- Tree: `e253d0486192e4544258f4880c5fa71b54b4badf`
- Date: 2026-12-04
- Branch: `main`
- Scope: PR #154 (browser-level verification of per-command permission changes, hard blocks and persistence) merged on main.
- Required test evidence: ULTRON checks run `47427599885` passed on PR #154 head `809e955687eb0a7f23e46fbe642542782ce0dd32`, including Node 20, Node 22, service-worker cache and PWA checks.
- Browser evidence: Playwright smoke run `47427599877` passed on the same PR head, including per-command permission selection, sensitive-action hard blocks and persistence after reload.
- The latest feature baseline includes PRs #149–#154: dashboard reliability, multi-provider routing, explicit provider consent, device readiness UI and permission-centre browser coverage.
- Real provider credentials/calls, physical Windows/Android behavior, account pairing, encrypted sync and wearable hardware remain untested or unimplemented.
- Previous recorded last-good: `ce4a130a3e2eb8cdcfb19ccd04a686f48329aaf7`.

Update this file to the verified main commit immediately before each merge. Never record an untested feature branch as the last-good commit.
