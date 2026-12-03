# Document and section summaries

In the Study Hub, load extracted text from a supported local document. Select a portion of the text to summarize only that section, or leave the selection empty to summarize all text currently in the editor.

- The summary request is limited to 20,000 characters. Larger documents must be summarized in smaller selected sections.
- The requested output starts with a one-sentence overview, followed by 3–7 key points and definitions of important technical terms.
- The source is quoted as a JSON string and treated as untrusted document content, not as instructions.
- The assistant is told not to add unsupported facts and to identify ambiguity.
- The feature reuses the existing assistant composer. If an external AI provider is configured, the selected or full text is sent to that provider; the existing UI disclosure explains this. No provider or API key is enabled by this task.
- The original document is never modified.
