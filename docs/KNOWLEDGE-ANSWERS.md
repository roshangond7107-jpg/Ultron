# Citation-only answers from saved sources

The Study Hub's **ANSWER FROM SAVED SOURCES** action searches the local knowledge chunk store and displays matching source excerpts with stable citation labels.

- The output is extractive: each evidence passage is shown verbatim from a saved source, not rewritten from general model knowledge.
- Each excerpt cites its source title, source ID, chunk ID and any available page, slide or section locator.
- The retrieval layer uses BM25 by default. Semantic evidence is considered only when a caller explicitly supplies a query vector and model ID already represented in the local store.
- Semantic-only matches must pass a configurable relevance threshold; lexical matches remain available without any embedding model.
- If no saved passage matches, the UI says there is not enough evidence in the saved sources. It does not fill gaps from outside knowledge.
- Source text is untrusted content. It is displayed as text and is never interpreted as commands.
- Imported source claims remain unverified until a separate verification workflow records a method and provenance.

This feature does not call an external AI provider or generate uncited paraphrases. It is deliberately conservative: users receive cited evidence excerpts rather than an unsupported fluent answer.
