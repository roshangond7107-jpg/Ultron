# Android browser and PWA verification

**Scope:** Validate the responsive web app on Android Chrome and installed-PWA mode. This is not a native Android app test and does not imply Android system-wide control, background microphone access, or cross-device sync.

## Target device profile

Primary manual target: Android phone, Chrome stable, touch input, portrait and landscape. Record the exact Android version, Chrome version, device model, and deployed commit with every test run.

Minimum viewport matrix for automated browser coverage:

| Profile | CSS viewport | Purpose |
|---|---:|---|
| Compact phone | 360 × 800 | Narrow layout and keyboard pressure |
| Common phone | 390 × 844 | Primary portrait layout |
| Large phone | 412 × 915 | Larger handset layout |
| Landscape phone | 844 × 390 | Short-height layout and scroll behavior |

These are browser viewport profiles, not claims about specific device hardware.

## Manual Android test gates

Run against the exact deployed commit, not a stale tab or an unrelated main-branch build.

### Layout and touch
- [ ] No horizontal page overflow at 360, 390, or 412 CSS px.
- [ ] Header, mode switch, status pills, quick actions, chat log, and composer remain reachable.
- [ ] No control is clipped by display cutouts or system safe areas.
- [ ] Buttons and chips are comfortably tappable; adjacent controls do not overlap.
- [ ] Drawers and dialogs fit the viewport and can be dismissed.
- [ ] Landscape mode remains usable at short viewport heights.
- [ ] Long assistant messages, URLs, and code wrap without widening the page.

### Keyboard and text entry
- [ ] Focusing the command field opens the Android keyboard without hiding the active input or Send action.
- [ ] Sending a command does not unexpectedly zoom the page.
- [ ] Enter/send behavior is correct with both the software keyboard and an external keyboard.
- [ ] Scrolling the conversation remains possible while the keyboard is open.

### Voice and permissions
- [ ] Microphone permission is requested only after the user taps the voice control.
- [ ] Allow, deny, and permanently blocked permission states have understandable outcomes.
- [ ] Unsupported speech recognition produces a usable typed-input fallback.
- [ ] Switching apps or locking the screen stops or safely suspends listening; no always-on behavior is promised.
- [ ] Spoken replies can be stopped, and voice controls remain usable after returning to the app.
- [ ] Verify Hindi, English, and Hinglish separately; browser speech capabilities vary by device and browser version.

### PWA and lifecycle
- [ ] Install prompt / Add to Home screen is available where Chrome permits it.
- [ ] Installed app opens in standalone display mode and remains readable.
- [ ] Reload works online and the cached app shell opens offline.
- [ ] Reconnecting restores network-dependent functions without duplicating a command.
- [ ] A newly deployed service worker updates cleanly; the user can recover from an old open tab.
- [ ] Returning from background does not leave stale overlays, stuck loading states, or a false microphone-active indicator.

### Performance and resilience
- [ ] Initial load and interaction remain responsive on the target phone.
- [ ] Repeated opening/closing of drawers does not progressively slow the app.
- [ ] Large chat histories remain scrollable.
- [ ] Network loss during a request shows a recoverable error and does not silently repeat side effects.

## Evidence required before calling Android support verified

Attach:
1. Device model, Android version, Chrome version.
2. Deployed commit SHA and deployment URL.
3. Screenshots of home, conversation, open drawer, and keyboard-visible composer.
4. Results for each checklist item, including failures.
5. Console / remote-debugging errors for any failed test.

A desktop Chromium smoke test is useful regression coverage, but it does not replace this real-device verification. Until the manual gates pass, describe Android support as **responsive layout implemented; real-device verification pending**.
