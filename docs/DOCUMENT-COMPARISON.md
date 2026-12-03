# Compare documents by section

Open two saved documents in the Study Hub comparison controls, load their common section headings, choose a section and compare it.

- The section picker is populated from headings shared by both documents. Markdown headings and common labels such as Chapter, Unit, Section, Topic, Page and Slide are recognized.
- Documents without headings are treated as one section named **Entire document**.
- The comparison prompt includes only the selected section from each source and limits each excerpt to 12,000 characters.
- The assistant is asked to identify shared ideas, differences, additions/omissions and contradictions without assuming either source is correct.
- Both excerpts are quoted as JSON strings and treated as untrusted document content, not instructions.
- The action reuses the existing assistant composer. If an external AI provider is configured, the two selected excerpts may be sent to that provider.
- Saved documents and originals are not modified.
