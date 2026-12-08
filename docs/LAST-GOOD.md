# Last known-good main commit

- Commit: `1fa24518bc2dd34d71312a0908a51642cc5f344a`
- Date: 2026-12-08
- Branch: `main`
- Scope: PR #251 (`agent/ui-adaptive-and-neural-universe`) completes the Spatial Living Intelligence UI architecture alongside PR #250 (`b205de5`): semantic obsidian/glass ORACLE vs crimson ULTRON design tokens (`src/ui/shell/themes.css`), pause-on-hidden/reduced-motion/low-power Living Intelligence Core (`src/ui/shell/intelligence-core.js`), slim collapsible navigation rail (`src/ui/shell/nav-rail.js`), real-only runtime status pills (`src/ui/shell/status-layer.js`), activity-driven Adaptive Context controller with 4 adaptive idle presets (`src/ui/shell/context-detector.js`), authentic stored-data Neural Universe knowledge graph (`src/ui/shell/neural-universe.js`), Edit/Repeat chat actions (`src/app/main.js`), and `W-010` window discovery/focus/graceful-close controls in `src/ui/windows-agent-panel.js`.
- Required test evidence: PR #251 (`7a713db`) and PR #250 (`d9a0537`) each passed `chromium-smoke`, `secret-scan`, `test`, `test-runtime (22)`, `test-runtime (24)`, and `windows-startup`.
- Local verification on 2026-12-08: `npm.cmd test` **557/557**; `npm.cmd run sw:cache:check` passes with `oracle-08309989c4a9`; `npm.cmd run pwa:check` 17/17; PDF.js 4.10.38, JSZip 3.10.1, and Tesseract OCR vendor checks pass; `npm audit` reports 0 vulnerabilities.
- Owner device check: CI does not prove live Windows tray/GUI foreground behavior on the owner's physical laptop, microphone quality, or external provider credentials. Those remain manual.
- Outstanding: 2 open Dependabot PRs (#245 `tesseract.js-core`, #246 `tesseract.js` 7.0.0 failing tests). Closed-unmerged branches await a fresh inventory before deletion. No `LICENSE` file. Rotate the local Windows helper pairing token.
- Previous recorded last-good: `fa8cee4562b019476900c03466c8353b0f75000d`.
