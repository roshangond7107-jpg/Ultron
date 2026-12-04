# Last known-good main commit

- Commit: `fc8f8a8068adaa7073c9ab66e0b849b449ebe6d8`
- Tree: `71826054de39bfac60050ef7630280c50990bca3`
- Date: 2026-12-04
- Branch: `main`
- Scope: PR #155 (project status and last-known-good documentation aligned with permission-centre browser coverage) merged on main.
- Required test evidence: ULTRON checks run `47427857692` passed on PR #155 head `68b4a2ee105708302a5f79f1a1fa8f6410500113`, including Node 20, Node 22, service-worker cache and PWA checks.
- Browser evidence: Playwright smoke run `47427857615` passed on the same PR head.
- Latest feature baseline includes PRs #149–#154: dashboard reliability, multi-provider routing, explicit provider consent, device readiness UI and permission-centre browser coverage.
- Real provider credentials/calls, physical Windows/Android behavior, account pairing, encrypted sync and wearable hardware remain untested or unimplemented.
- Previous recorded last-good: `df4ee43fa6cec909d8902af900974e1e7a33ada5`.

Update this file to the verified main commit immediately before each merge. Never record an untested feature branch as the last-good commit.
