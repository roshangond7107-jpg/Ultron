# Local TXT and Markdown reader

ORACLE reads UTF-8 `.txt`, `.md` and `.markdown` files locally. It strips a leading UTF-8 BOM, normalizes CRLF/CR line endings to LF, and preserves Markdown as plain text. Markdown is not rendered as HTML and embedded tags are not executed.

- Maximum file size: 10 MB.
- Extracted content is saved in IndexedDB and can be loaded into the shared text area for search and read-aloud.
- Binary-looking content containing NUL bytes is rejected.
- The original file is never modified or uploaded.
