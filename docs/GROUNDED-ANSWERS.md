# Answers grounded only in saved sources

The knowledge panel can turn retrieved chunks into a source-grounded response. It does not ask an external model to invent or paraphrase an answer. Instead, it displays short verbatim passages from retrieved saved sources and attaches the source title plus page, slide or sheet locator when available.

- A result is included only when its source record exists.
- Duplicate source/chunk passages are removed.
- Excerpts are length-bounded.
- If no supporting passage exists, ORACLE reports that it could not find an answer in saved sources; it does not fall back to uncited general knowledge.
- If the search query changes after retrieval, the user must search again before building the answer.

This is an extractive answer, not independent fact verification. The cited source may itself be incomplete or incorrect. Truth-state labels for individual claims are handled by the next knowledge task.
