# Hinglish command evaluation set

Version 1 contains 100 manually authored utterances covering help, mode switching, tasks, reminders, study, calendar, notifications, voice, notes, quizzes, privacy, search and settings.

## How to interpret it

- Every utterance has a stable ID, intent, script label and risk label.
- `baselineStatus: not-yet-verified` is deliberate: this fixture is a test corpus, not evidence that the current command parser already understands every utterance.
- `external-action` cases should open a reviewable destination or confirmation step; they must not silently send, call, purchase or submit.
- `permission-request` cases must use the browser's explicit permission flow; merely mentioning a permission must not request it.
- `local-write` cases should be tested with disposable local data and reversible settings.
- The corpus mixes Roman Hinglish, Devanagari Hindi, English and mixed-script commands.

## Running

Run the repository's standard test suite with `npm test`. The dataset integrity test verifies 100 unique utterances and the expected metadata. It does not execute commands against the live UI; browser/device command evaluation remains a manual/automation follow-up.

## Extension rules

Add new utterances with a new ID, preserve existing IDs, and do not change a baseline result without recording the reason. Add examples for unsupported phrases instead of silently removing them.

## Script label rules

For this corpus, `mixed` means an utterance contains both Latin and Devanagari text. A Latin-only Hindi phrase is labeled `roman-hinglish`, including when it also contains English words; `english` is reserved for Latin-only English phrases. Devanagari-only phrases use `devanagari`.
