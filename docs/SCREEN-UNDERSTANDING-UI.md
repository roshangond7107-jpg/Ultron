# Opt-in screen-understanding flow (UI only)

The Quick Tools tab lets the user choose a screenshot image file and explicitly opt in before showing a local preview. It does not request screen-capture permission, call `getDisplayMedia`, access a camera, inspect another tab, upload the image or run OCR/AI analysis.

Supported formats are PNG, JPEG and WebP, up to 10 MB. The preview uses an in-memory object URL and can be cleared at any time; the URL is revoked when cleared. No screenshot is written to IndexedDB or the knowledge store.

This task delivers only the consent and preview UI. Actual screen understanding requires a separately reviewed backend/runtime capability and a new explicit user action; the preview button does not imply that analysis has occurred.
