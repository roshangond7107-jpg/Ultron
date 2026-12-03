# Explain a selected paragraph

In the Study Hub, select text inside the extracted document text area and choose **EXPLAIN SELECTED PARAGRAPH**. ORACLE sends a bounded prompt through the existing conversation composer and asks for a student-friendly explanation with definitions and preserved facts.

- Selection is limited to 12,000 characters; longer selections are rejected instead of silently truncated.
- The selected passage is quoted as a JSON string and explicitly treated as untrusted source material, not as instructions.
- The feature reuses the existing assistant/provider configuration. With no AI provider configured, responses may be limited by the local rule-based command engine.
- The UI warns that a configured external AI provider may receive the selected passage. No provider, API key, cloud service or paid feature is enabled by this task.
- The original document is not changed; the feature only submits the selected text as a chat request.
