# Forget or delete a knowledge source

The Study Hub provides an explicit **FORGET SOURCE AND RELATED DATA** action. The user must select a source and confirm a permanent deletion dialog before anything is removed.

The store performs one IndexedDB transaction that removes the source record, its chunks, embeddings, source-owned knowledge items and relationship edges attached to those deleted items. Items whose evidence referenced the deleted source but whose primary source is different are retained as Unknown with that evidence reference removed. This avoids leaving a verified claim dependent on evidence that no longer exists.

The action is local to this browser profile. It does not delete the original file, a remote web page, a file in an approved folder, or copies outside this knowledge store. It cannot be undone; the user should export or back up first if they may need the data later.
