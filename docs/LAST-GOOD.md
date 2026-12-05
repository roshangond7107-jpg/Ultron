# Last known-good main commit

- Commit: `66564c6ec874c16593eee339706f28a7b1a783ef`
- Date: 2026-12-05
- Branch: `main`
- Scope: PR #173 merges the bilingual Hindi/English/Hinglish voice assistant on top of the verified `e6a0f03` baseline (multi-provider AI routing, execution approvals, device profiles, Windows helper, PWA release gates, ORACLE/ULTRON HUD and Study Hub).
- Required test evidence: PR #173 head `e28a6fe8b5880bc60b8001d6c05c030d03a5af88` passed ULTRON checks run `47488642329` (Node 20/22 service-worker cache, PWA readiness and full test suite), Browser smoke (Playwright) run `47488642350`, and Windows laptop startup smoke run `47488642331`. Post-merge ULTRON checks run `47488758791` passed on `66564c6ec874c16593eee339706f28a7b1a783ef`, and Pages deploy plus Lighthouse run `47488758602` passed.
- Browser evidence: Playwright smoke run `47488642350` passed on the squashed PR head and covered modes, microphone-denial fallback, Study Hub persistence, settings, responsive layouts, Android emulation, offline reload, network gate, emergency lock and AI provider consent. Local Chromium smoke also exercised the voice flows recorded in `docs/HANDOFF.md`.
- Known follow-up: the legacy `pages-build-deployment` run `47488757717` failed only because `docs/HANDOFF.md` was appended in ANSI. The docs-only follow-up restores UTF-8 and adds `tests/docs-encoding.test.mjs`; it must pass before the next feature merge.
- Previous recorded last-good: `e6a0f0367e9f30c27893c4f212603e19a2f47988`.
