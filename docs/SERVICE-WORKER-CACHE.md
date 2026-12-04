# Service-worker cache version automation

The service-worker cache name is derived from the sorted, unique local precache paths **and the contents of every referenced file**. This means adding, removing or editing a precached asset changes the cache name; a content edit no longer relies on a developer remembering to increment a manual version.

After editing a precached asset or the `c.addAll([...])` list, run:

```powershell
npm run sw:cache
```

CI verifies that the committed cache name matches the current file contents:

```powershell
npm run sw:cache:check
```

The helper rejects duplicate paths, absolute paths, external URLs, path traversal, query/hash fragments and non-literal entries. The root entry `./` is fingerprinted using `index.html`. The script changes only the cache constant; it does not add assets or change fetch/network behavior. Review the precache list and resulting `sw.js` diff before committing.

The hash is a cache-invalidation fingerprint, not a security signature.
