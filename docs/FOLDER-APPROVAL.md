# Folder approval and revocation

The Study Hub's Folder Access controls use the browser File System Access API.

1. Choose Folder opens the browser's native directory picker only after a direct user click.
2. Grant Read Access requests read-only permission in a separate click. ORACLE stores the directory handle only after the browser reports permission as granted.
3. The approved-folder list shows saved handles on this device.
4. Remove Saved Folder Access deletes ORACLE's stored handle after a confirmation prompt. It prevents future ORACLE searches through that saved entry.

Removing ORACLE's stored handle does not necessarily revoke the browser's site-level permission. The UI says so clearly; if the user wants to remove that browser permission too, they must do it in the browser's site settings.

Folder approval never starts a scan. Searching remains a separate explicit action. The feature reads supported files only, does not modify them and does not upload them. Browser support generally requires a secure context such as HTTPS or localhost.
