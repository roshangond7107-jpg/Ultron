# Playwright end-to-end smoke tests

The separate `Browser smoke (Playwright)` workflow starts the local Node server and drives Chromium through the highest-value basic UI paths:

- Load the home page and verify HTTP 200/title.
- Switch ORACLE / ULTRON modes in both directions.
- Open and close the workspace panels.
- Submit a typed `help` command.
- Fail on uncaught page-level JavaScript errors.

The workflow installs a pinned Playwright package without changing the application's dependency manifest or lockfile, then installs Chromium on the Ubuntu 22.04 runner. It does not request microphone/camera permissions or test external providers. Manual testing is still required for mobile devices, screen readers, offline behavior, permission prompts and real voice hardware.

Run locally after installing Playwright and Chromium:

```powershell
npm install --no-save --no-package-lock playwright@1.56.1
npx playwright install chromium
npm start
```

In a second terminal:

```powershell
node tests/e2e/smoke.mjs
```
