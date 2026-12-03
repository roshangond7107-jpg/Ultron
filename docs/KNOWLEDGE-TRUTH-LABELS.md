# Truth-state labels on sourced answers

Every extractive answer passage is labeled using the knowledge item's saved truth state:

- **Verified** — the record has an explicit verification method and timestamp, and source evidence or explicit user confirmation.
- **Inferred** — the record identifies an inference method and may include a confidence value.
- **Unknown** — there is not enough recorded verification information to label the passage otherwise.

When a chunk has an exact evidence reference to an item, that item's label is used. When a source has exactly one knowledge item, the item label can be applied to its chunks. If multiple items exist for a source and no exact chunk evidence resolves the match, the passage is labeled Unknown rather than guessing.

The label describes the saved verification record, not an independent fact-check. A Verified label does not guarantee that the source itself is correct. Imported documents and study records remain Unknown unless a user or explicit verification workflow changes their state.
