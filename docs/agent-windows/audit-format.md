# Windows Helper Audit Format

The helper writes one JSON object per line to the ignored local file `agents/windows/logs/audit.jsonl`. Rotated files use `.1`, `.2`, and so on. The newest file is the unsuffixed file.

## Record fields

| Field | Meaning |
|---|---|
| `time` | UTC ISO-8601 timestamp |
| `action` | Fixed action name |
| `result` | Short result label |
| `approval` | Whether an explicit approval flag was supplied |
| `code` | Short structured result code |
| `prevHash` | SHA-256 hash of the previous retained record |
| `hash` | SHA-256 hash of this record's fields except `hash` |

The first retained record links to 64 zeroes. Records are chained in chronological order across rotated files, oldest archive first. Rotation renames files and does not rewrite retained lines. When the archive limit is reached, the oldest archive is removed; tamper verification therefore covers retained records only.

## Privacy

The audit logger records only action name, result, approval flag, code and timestamp. It does not accept arbitrary action payloads. The redaction utility also masks bearer tokens, long token-like strings, user-profile paths, six-digit codes, long digit sequences, and fields whose names indicate credentials or payment information. Clipboard contents are never passed to the logger.

## CLI

From the repository root:

```powershell
node agents/windows/src/audit-cli.js verify
node agents/windows/src/audit-cli.js view 20
node agents/windows/src/audit-cli.js export .\\agent-audit-export.jsonl
```

Export creates a new file and refuses to overwrite an existing destination.
