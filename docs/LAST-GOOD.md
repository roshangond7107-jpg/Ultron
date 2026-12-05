# Last known-good main commit

- Commit: `e3a95920f57482ef8f27e0f7837b65f66e495074`
- Date: 2026-12-05
- Branch: `main`
- Scope: includes merged PRs #179 (local knowledge search), #180 (stacked-PR CI and pinned Gitleaks), #182 (dashboard/accessibility and UI fixes), #183 (speech queue watchdog race fix), #185 (permission alias and static symlink hardening), plus the task pause/resume checkpoint race fix.
- Latest main validation: ULTRON checks run `47506047138` passed the Node 20 and Node 22 test jobs, service-worker cache check, PWA readiness, pinned Gitleaks scan, and stable `test` job. GitHub Pages deployment run `47506047160` succeeded.
- Latest PR-level browser and Windows evidence: Chromium smoke and Windows startup smoke passed on the final PR #185 head; the task pause/resume fix also passed its PR browser and Windows smoke runs before merge. These are automated smoke checks, not exhaustive hardware validation.
- Service-worker cache fingerprint at this commit: `oracle-6ccabe6e174d`.
- Owner device check: the owner confirmed the app opens and a laptop mode-toggle button works; Android buttons and several features also work. Microphone, camera, provider credentials, helper token rotation and wearable hardware are not fully verified.
- Outstanding: PR #145 launcher hardening is held for review; PR #78 export remains blocked by its unmerged document-reader stack; PR #175 task journal is an optional foundation without runtime wiring. No branches were deleted.
