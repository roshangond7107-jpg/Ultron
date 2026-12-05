# ORACLE PWA release checks

This checklist describes automated release checks; it is not a claim that every browser or device has passed manual testing.

## Why the checks are split

Lighthouse removed its legacy PWA category in version 12. The current Lighthouse workflow therefore measures performance, accessibility, best practices and SEO. ORACLE separately checks the project-specific PWA signals that the removed category used to cover.

## Automated checks

Run locally:

```powershell
npm run pwa:check
npm test
```

The PWA readiness audit validates:

- Document language, character encoding, viewport and theme color.
- A local, valid web app manifest with app name, short name, start URL, scope, display mode and theme color.
- Existing 192px and 512px icons.
- A service worker registration, install/activate handlers, shell precache and explicit offline fallback.
- Safe relative asset paths that cannot escape the repository root.

The GitHub Pages workflow runs Lighthouse 13 after deployment and enforces these initial score floors:

| Category | Minimum |
| --- | ---: |
| Performance | 0.45 |
| Accessibility | 0.80 |
| Best practices | 0.80 |
| SEO | 0.70 |

Reports are uploaded as a 14-day workflow artifact. These are conservative starting thresholds; adjust only after reviewing measured reports, not to silence a failing check.

## Still requires manual verification

- Install the app from a supported browser and verify the installed icon/name.
- Test first install, update activation and offline reload on a real browser.
- Check 360px, 390px and 414px layouts and keyboard/screen-reader behavior.
- Verify the app's actual offline and temporary-online controls.
- Repeat the launch and offline tests on the owner's Windows laptop.

A green CI result does not replace these manual checks.
