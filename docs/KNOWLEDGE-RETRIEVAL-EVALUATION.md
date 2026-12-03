# 50-question retrieval evaluation set

The local evaluation fixture contains 50 synthetic study passages and 50 questions across Biology, Physics and Chemistry. It covers English, Hindi and Hinglish, including Devanagari and Latin-script terms.

The runner reports Hit@1, Hit@3, Hit@K, mean reciprocal rank (MRR), Recall@K and language-level results. The default cutoff is K=5. Every query has an explicit relevant chunk ID, making the fixture deterministic and suitable for regression tests.

This is a controlled software regression set, not a measure of real-world scientific accuracy or a substitute for testing against a user's actual study documents. The passages are short synthetic snippets designed to test ranking, tokenization and bilingual query handling. Semantic retrieval can be evaluated by injecting query embeddings and model-matched chunk embeddings into the retrieval options; the default baseline remains local lexical BM25.
