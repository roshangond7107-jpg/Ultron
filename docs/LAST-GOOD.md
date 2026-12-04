# Last known-good main commit

- Commit: `96f241f3fc016fa0f3611fd8859c5b8621747117`
- Tree: `f9681962e8a7c2920c7a930594e66c2bd1297bd5`
- Date: 2026-12-04
- Branch: `main`
- Scope: PR #158 corrected the unsupported-task test fixture after PR #156 aligned provider routing with actual text-only capabilities.
- Required test evidence: ULTRON checks run `47428876074` passed on PR #158 head `6eb38f8a43ee82943e33719c8b43840f1d7341bd`, including Node 20, Node 22, service-worker cache and PWA checks.
- Browser evidence: Playwright smoke run `47428876229` passed on the same PR head.
- Current AI task support is text-only: general, reasoning, coding, research-style routing and fast. Image attachments/vision analysis and live web search/grounding are not implemented in the current gateway.
- Real provider credentials/calls, physical Windows/Android behavior, account pairing, encrypted sync and wearable hardware remain untested or unimplemented.
- Previous recorded last-good: `fc8f8a8068adaa7073c9ab66e0b849b449ebe6d8`.

Update this file to the verified main commit immediately before each merge. Never record an untested feature branch as the last-good commit.
