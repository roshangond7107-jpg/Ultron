# Service-worker cache version automation

The service-worker cache name is derived from the sorted, unique local asset paths in its `c.addAll([...])` precache list. This makes cache invalidation deterministic: adding or removing a precached asset changes the cache name automatically.

After editing the precache array, run:

```powershell
npm run sw:cache
```

CI verifies the committed cache name:

```powershell
npm run sw:cache:check
```

The helper rejects duplicate paths, absolute paths, external URLs, path traversal, query/hash fragments and non-literal entries. It changes only the cache constant; it does not add assets or change network behavior. Review the precache list and the resulting diff before committing.
