# Phases 3–7 — Offline student features and release checks

## Phase 3 — Commands added
- Contacts: save/list/delete; 10-digit Indian numbers receive +91; replacing/deleting asks for confirmation.
- Call, SMS and WhatsApp commands hand off to the device/app only after confirmation; the user reviews and places/sends the action.
- Calendar: event links for today/tomorrow at a specified time, plus a calendar-today shortcut.
- Notifications: permission is requested only after the explicit command; reminders use browser notifications when permission is granted.
- Screen wake lock: explicit keep-screen-on and allow-screen-off commands.

## Phase 4 — Lesson mode added
- Create a lesson and append short parts, each with explanation, question and answer.
- Start lesson reads a part and asks its question; the next typed/voice response is checked.
- Incorrect first-round parts are repeated; a first-round score is reported.
- Includes the built-in `Sample: Cell Basics` lesson.
- Saved lesson content is local and shared across ORACLE / ULTRON.

## Phase 5 — Study tracking added
- Start/stop study sessions by subject.
- Daily and rolling seven-day totals plus subject totals.
- Weak topics are derived from missed lesson parts and shown with `weak topics`.

## Phase 6 — Backup / restore
- Backup now includes contacts, lessons, study sessions and lesson results, alongside all legacy data.
- Restore rejects non-object JSON and known data keys with invalid non-array values.
- Restore and destructive contact operations use confirmation.
- Legacy backups remain accepted when they contain recognised array keys.

## Phase 7 — Offline and tests
- Service-worker cache bumped to `oracle-v10` and includes the premium dashboard assets.
- Added `tests/student-dashboard.test.mjs` for command/backup/UI/offline asset presence.
- GitHub Actions `npm test` passed through commit `fe463bd866675aa4d248201344ea01df0bb351b5` (run 47082219464).
- Final branch test run passed on commit `ebfa554332f91b236d3f6c5303f05ca528360e08` (run 47082600038).

## Important verification limits
- GitHub Actions verifies automated Node tests and inline-script syntax, not real browser behavior.
- 390px and laptop visual checks, voice command walkthroughs, notifications, Wake Lock, phone/SMS/WhatsApp handoffs, and offline reload have not been exercised in an attached browser.
- No screenshots are available from this connector-only environment.
