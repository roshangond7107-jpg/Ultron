# Beginner testing guide

This guide is for testing the current `main` branch of ORACLE / ULTRON. Features that exist only in draft pull requests are not part of this checklist. Read [Project Status](STATUS.md) before testing so you know what is and is not expected to work.

## 1. Prepare safely

1. Use a recent desktop browser (Chrome or Edge is the primary target for this prototype).
2. Install Node.js 20 LTS or newer.
3. Download/clone the repository and keep it in a normal user-writable folder.
4. Do not add API keys, passwords, payment information or personal documents to test data.
5. Use sample names and fictional study records. Back up any real study data before experimenting.

## 2. Install and start

1. On Windows, double-click `SETUP-ORACLE.bat`.
2. Wait for dependency installation and `npm test` to finish.
3. If setup reports an error, copy the full terminal output; do not repeatedly reinstall or delete project files.
4. Double-click `START-ORACLE.bat`. It starts the ORACLE server and, when available, the Windows helper in separate minimized windows.
5. Keep the **ORACLE Server** and **Windows Helper** windows open. The launcher opens the browser after the app health check; if it does not, open `http://127.0.0.1:3000` manually.
6. Confirm the dashboard loads. Open browser developer tools and check the Console for uncaught errors.

Manual alternative from PowerShell:

```powershell
npm install
npm test
npm start
```

## 3. Core UI and identity

- [ ] Confirm the dashboard loads after a refresh.
- [ ] Switch between ORACLE and ULTRON; confirm the visible mode changes.
- [ ] Open and close the workspace panels.
- [ ] Navigate panel tabs with the mouse and keyboard.
- [ ] At a narrow viewport around 390 CSS pixels, check that the page has no horizontal overflow.
- [ ] Repeat at a typical laptop width.
- [ ] Confirm buttons have visible focus and controls have understandable labels.

Expected: the app remains usable, the mode is visible, panels open/close, and content is not clipped.

## 4. Study Workspace

Use fictional sample data.

- [ ] Add a task with a title and priority.
- [ ] Mark the task complete and confirm the status changes.
- [ ] Add a note and confirm it remains after refresh.
- [ ] Add or edit a timetable entry.
- [ ] Add a reminder and verify its details are shown.
- [ ] Add an exam countdown.
- [ ] Create a flashcard and review it.
- [ ] Add a mistake or lesson record.
- [ ] Inspect quiz/session summaries and daily/weekly analytics.
- [ ] Export a backup to a safe test folder.
- [ ] If testing restore, use a copy of the test backup and read the replacement confirmation before proceeding.

Expected: sample records appear in the relevant panels and remain available after refresh. Do not use production study data for destructive restore tests.

## 5. PDF workflow

1. Select a small, non-sensitive sample PDF from your device.
2. Confirm the browser preview opens.
3. Try the extraction control and observe progress.
4. Try the cancel control on a longer test file.
5. Confirm extracted text is shown and page/bookmark metadata remains available.
6. If first-use extraction cannot load, check network access and try the documented copy/paste fallback.

Expected: only the file you selected is opened. Do not assume the PDF is uploaded or that every PDF layout is parsed perfectly. The current main extraction path is bounded.

## 6. Voice and permissions

- [ ] Try text commands first; typing must remain available.
- [ ] If supported, explicitly start browser speech recognition and check the transcript.
- [ ] Try speech synthesis and its stop control.
- [ ] Deny a permission request once and confirm the app shows a usable fallback.
- [ ] Confirm camera and notification permissions are not requested merely by loading the page.

Browser speech recognition may use a browser/provider service. Do not dictate sensitive information during testing.

## 7. Offline behavior

1. Load the app while online.
2. Wait for the service worker to install.
3. Use browser developer tools to switch the network to Offline.
4. Refresh once and note which cached app-shell resources remain available.
5. Try a feature that needs an uncached resource and confirm the app reports that it is unavailable.
6. Restore the network and refresh again.

Expected: cached assets may load offline; do not expect uncached files, external providers or remote AI services to work offline.

## 8. Automated tests

Run:

```powershell
npm test
```

Expected: the process exits with code 0. If a test fails, record the test name and full output. Do not edit or delete a failing test merely to get a green result.

GitHub Actions also runs the `ULTRON checks` workflow for pull requests targeting `main`. A separate native Windows startup workflow is being added in PR #147; its hosted-runner pass does not replace testing on your own Windows laptop.

## 9. Record a useful bug report

For each issue, record:

- Browser name and version.
- Operating system and approximate viewport width.
- Current branch and commit SHA.
- Exact steps taken, in order.
- Expected behavior and actual behavior.
- Exact error text from the page or terminal.
- Whether the issue reproduces after a normal refresh.

Use fictional test data in reports. Do not include passwords, API keys, personal documents, phone numbers or other private information.

## 10. Features not covered by this guide

Do not mark unfinished features as tested just because a similarly named button or draft implementation exists. In particular, cross-device sync, native Windows/Android automation, persistent background agents, full semantic knowledge answers and universal app control are not release-ready capabilities on the current `main` branch.

See [the backlog](BACKLOG.md) for dependencies and [the shared handoff board](HANDOFF.md) for owner checks.
