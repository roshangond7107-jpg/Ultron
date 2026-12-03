# Folder approval and revoke controls

The Study Hub exposes an **APPROVE A FOLDER** action that opens the browser's native directory picker in read-only mode. Nothing is selected or scanned until the user clicks the button and chooses a folder.

Each approved folder is listed with its name, approval time and current read-permission state. If permission is no longer granted, the user can click **RE-APPROVE READ ACCESS**; the app does not request permission during a background search.

**REMOVE APPROVAL** deletes ORACLE's stored directory handle from IndexedDB, so the app can no longer search that folder. The browser does not provide a standard page API to revoke the origin's permission grant itself; if the user also wants to clear the browser-level grant, they can do so in the browser's site settings. The app never deletes or modifies folder contents.

The directory picker requires a secure context and a user gesture, and browser support varies. Unsupported browsers receive an explanatory message rather than a hidden fallback or automatic folder scan.
