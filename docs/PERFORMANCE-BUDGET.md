# Low-end laptop performance budget

This document defines **release targets**, not measured results. No feature should be described as meeting the budget until it has been measured on a repeatable reference device and the result is recorded with the browser, OS, commit and test data.

## Reference device class

Use a modest Windows laptop with:
- 2-core / 4-thread mobile CPU from an older generation.
- 8 GB RAM.
- Integrated graphics.
- SATA SSD (or slower storage for an additional stress pass).
- Current stable Chrome or Edge at a 1366 × 768 display size.

The goal is a usable student assistant, not a workstation benchmark. Keep the app useful without a local language model, GPU compute or a paid remote AI provider.

## Target budgets

| Area | Target | Measurement |
|---|---:|---|
| Cold app shell to usable controls | ≤ 6 seconds | New browser profile, local server, first load; median of 5 runs. |
| Warm reload to usable controls | ≤ 3 seconds | Same profile and cache; median of 5 runs. |
| Main-thread long tasks during idle startup | No task > 200 ms after initial mount | Performance trace from navigation through 30 seconds. |
| Idle CPU after startup settles | Near 0%; no sustained busy loop | Task Manager / browser performance monitor over 60 seconds. |
| App tab memory, no PDF open | ≤ 250 MB after 5 minutes | Browser task manager, same scenario each run. |
| App tab memory, PDF preview/extraction | ≤ 450 MB peak for a representative 100-page PDF | Record PDF size, page count and peak memory. |
| Static app assets | ≤ 10 MB total precached payload, excluding optional vendor data not required by the shell | Sum actual response transfer sizes from the service-worker asset list. |
| Search and list interactions | ≤ 150 ms for a typical local dataset (≤ 1,000 records) | Measure 10 repeated searches and record median/p95. |
| Responsive layout | No horizontal overflow at 360, 390, 414 and 1366 CSS px | Compare document/body scroll width to viewport width. |
| Optional model behavior | No automatic model download or load | Inspect network log and startup trace with no explicit opt-in. |

Targets are intentionally conservative. If the reference device cannot meet one, record the measured result and propose a smaller payload, lazy load, batch size reduction or feature fallback before raising the budget.

## Implementation rules

1. Keep the first screen and core typed-command path independent of optional AI, PDF, OCR and semantic-search modules.
2. Lazy-load heavy readers and optional processing only after the user selects the feature.
3. Process large documents in bounded batches and provide cancellation/progress. Do not read an entire large file into multiple redundant in-memory copies.
4. Never auto-download embeddings or language models. Keep lexical search as the low-resource fallback.
5. Avoid polling when the page is hidden. Any required reminder poll must be low-frequency and must stop when the page is closed.
6. Bound local history, list rendering and search result counts. Use pagination or incremental rendering before large collections become sluggish.
7. Keep images and canvases bounded; release object URLs, workers and large buffers when the user closes the related view.
8. Preserve typing and non-voice workflows when speech APIs are unsupported or unavailable.
9. Do not add background network activity, trackers or remote fonts to improve appearance.
10. Any budget change requires a measured comparison and an explanation of the trade-off.

## Repeatable test protocol

1. Record laptop CPU, RAM, storage type, Windows version, browser version and display scale.
2. Use the same commit and a clean browser profile. Disable unrelated heavy applications where practical.
3. Run five cold starts and five warm reloads; record each duration, median and slowest run.
4. Leave the page idle for 60 seconds and record CPU/memory.
5. Add 100 sample tasks and 100 sample notes; test search and list interaction latency.
6. Open a representative 100-page PDF; record file size, extraction duration, peak memory and cancellation responsiveness.
7. Repeat viewport checks at 360, 390, 414 and 1366 CSS px.
8. Inspect the network panel for unexpected model downloads, external fonts, trackers or background requests.
9. Attach the trace or numeric results to the PR. Do not include private documents or personal data.

## Release gate

A green unit-test run does not prove this budget is met. A release candidate needs at least one measured run on the reference device class, plus a mobile-width check and an offline reload check. If the target device is not available, mark the result **not measured** rather than passing by assumption.
