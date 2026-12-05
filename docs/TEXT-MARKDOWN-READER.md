# Local TXT and Markdown reader

Study Hub can import local `.txt`, `.md`, and `.markdown` files into the existing browser-local document library.

## Behavior

- Files are read in the browser; the original file is not uploaded or modified.
- UTF-8 is required. A leading UTF-8 BOM is removed and CRLF/CR line endings are normalized to LF.
- Markdown is stored and displayed as plain text. HTML, scripts, links, and embedded markup are never rendered or executed.
- Imported text is saved as one logical section in IndexedDB and can be reopened through the existing saved-document workflow.
- Source citations identify the imported document and its single logical section.

## Limits and validation

- Maximum input size: 5 MB.
- Empty files, NUL-containing binary-looking files, invalid UTF-8, unsupported extensions, and files exceeding the size limit are rejected.
- The text-reader module is included in the service-worker app-shell precache for offline use after the app has cached its assets.

## Privacy

The reader performs no network request and does not send document contents to an AI provider. The saved text remains in the current browser profile's local IndexedDB document library. Clearing browser site data can remove it; export important data before clearing storage.
