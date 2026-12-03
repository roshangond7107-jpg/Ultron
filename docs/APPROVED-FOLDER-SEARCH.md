# Search approved local folders

The folder search module only traverses directory handles that the user has explicitly approved. Search checks existing read permission and does not trigger a permission prompt during scanning.

- Supports `.pdf`, `.docx`, `.pptx`, `.xlsx`, `.csv`, `.txt`, `.md`, `.markdown` and common image filenames.
- Filename/path search applies to supported file types. Content search is currently limited to small `.txt`, `.md`, `.markdown` and `.csv` files.
- Defaults: 1,000 files, depth 4, 2 MB per text file and 20 MB total text content per search.
- Search results contain relative paths and metadata; source files are not opened for writing or modified.
- Directory handles are stored in IndexedDB with read-only intent. Permission state is checked before each search; denied or expired access is reported and never silently re-requested.

The browser's File System Access API is not available in every browser and requires a secure context and a user gesture for directory selection. See [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker) and [Chrome's File System Access guide](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access).

The next folder-access task adds the visible approval and revoke controls. No folder is selected or scanned automatically, and no file contents are uploaded.
