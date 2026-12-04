# Last known-good main commit

- Commit: `c995a1bd6d512f8290dcdc4b8498cd09a6f0ca5e`
- Tree: `16a82f910dfc8a6cd30e46baee3690348c0cd3bd`
- Date: 2026-12-04
- Branch: `main`
- Scope: PR #151 (explicit per-provider consent, consent revocation, provider request gating and offline precache coverage) merged on main.
- Required test evidence: ULTRON checks run `47426475050` passed on PR #151 head `850f456c3c4106b30d624808172526fbf5a2106e`, including Node 20, Node 22, service-worker cache and PWA checks.
- Browser evidence: Playwright smoke run `47426474724` passed on the same PR head, including mocked provider opt-in, request gating and revocation.
- Live external provider credentials are not configured, so real provider calls remain untested.
- Owner-side Windows 11 launch, physical Android behavior and wearable hardware remain UNTESTED.
- Previous recorded last-good: `c2934944a57ded6b749a0116e6892921308b6aaa`.

Update this file to the verified main commit immediately before each merge. Never record an untested feature branch as the last-good commit.
