# Per-collection permissions

Knowledge collections use an explicit, deny-by-default permission matrix for the local principals `assistant`, `search`, `exporter` and `backup`. Each principal can receive `read`, `search`, `write` or `export` capabilities. Every capability defaults to denied.

- The local user always retains access to manage their own local records.
- Sources can be assigned to a collection or moved back to private/unassigned storage. Moving a source also moves its source-linked knowledge items, so an old collection grant cannot keep exposing them.
- Unassigned sources are visible only to the local user.
- Source collection membership is authoritative for source-linked items. Items cannot be assigned to a different collection from their source, and evidence sources attached to one item must share its collection.
- Search results contain passage text, so the assistant must have both `read` and `search` enabled. Building an answer separately requires `read`. Export workflows must request the `export` capability.
- `listAccessibleChunks` and `listAccessibleItems` enforce the selected principal and capability. Retrieval and saved-source answers use these filtered methods rather than unrestricted local-user methods.
- The Study Hub UI allows users to create collections, assign sources, grant assistant read/search access and grant exporter export access.

This is a local application access policy, not multi-user authentication or a substitute for operating-system/browser security. No permissions are granted automatically, and the assistant receives no collection access until the user explicitly enables it.

## Capability behavior

| Principal | Capability | Effect |
|---|---|---|
| assistant | read | May receive saved items and answer excerpts |
| assistant | search | May search passage text; requires read as well |
| search | read + search | May run a text-returning search |
| exporter | export | May include the collection in an export |
| backup | read | May include the collection in a backup |
| any principal | write | Reserved for explicitly authorized write workflows |

Granting a capability does not grant any other capability. The current Study Hub controls expose assistant read/search and exporter export; search and backup principals remain denied unless a future explicit control is added.
