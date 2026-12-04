# Playwright end-to-end smoke tests

The separate `Browser smoke (Playwright)` workflow starts the local Node server and drives Chromium through actual user-visible behavior:

- Load the home page and verify HTTP 200/title.
- Switch ORACLE / ULTRON modes in both directions.
- Open the workspace panel and navigate to Study Hub.
- Create a task through the Study Hub UI and verify its saved state through the runtime API.
- Change reply and voice language selectors.
- Close the panel and submit a typed `help` command.
- Resize to 390px and assert that the document/body do not overflow horizontally.
- Reload and verify the Study Hub task remains stored.
- Fail on uncaught page-level JavaScript errors.

The CI workflow uses Ubuntu 22.04 with a pinned Playwright version and Chromium. It installs Playwright without changing the app's package manifest or lockfile.

It does not request microphone/camera permissions or test remote providers. Manual testing is still required for mobile devices, screen readers, offline behavior, permission prompts, PDF variation and real voice hardware.

## Run locally

```powershell
npm install --no-save --no-package-lock playwright@1.56.1
npx playwright install chromium
npm start
```

In a second terminal:

```powershell
node tests/e2e/smoke.mjs
```
