# Assumptions

- **Data is synthetic and illustrative.** The 32 application records in `data/applications.json` are written by hand from general knowledge. They name no companies, numbers or statistics. `example_use` fields start with "Illustrative".
- **Thresholds are calibrated on our own eval set** (`data/eval_set.json`, 155 queries: 111 positive/paraphrase/cross-branch and 44 negative/adversarial) with `scripts/calibrate.py`, and stored in `data/config.json`. They fit nomic-embed-text on this dataset. Adding many records or changing the embedding model requires re-running calibration. Because the eval set was also used to pick the threshold, reported hit@3 and correct-reject are optimistic.
- **Scores are cosine similarity** between the query (topic + branch) and each record, plus a +0.02 soft boost when the branch matches. Branch is never a hard filter, so cross-branch matches work.
- **The LLM is llama3.2:1b on CPU.** It is weak: it can paraphrase loosely and invent details. Mitigations: grounding prompt using only the retrieved record, citation check, ungrounded-term check, template fallback. Only the top result gets LLM-written projects; results 2 and 3 get an LLM explanation with template projects. Search with explanations takes about 13 s on CPU. `explain=false` returns template text instantly.
- **Gap drafts (`/api/gaps/draft`) are unverified** model output and are never added automatically.
- If Ollama is down, the app falls back to hashed n-gram embeddings with separate (rough, uncalibrated) thresholds and template text.
- Live-added applications are stored in `data/added.json`; unanswered topics in `data/unanswered.json`.

