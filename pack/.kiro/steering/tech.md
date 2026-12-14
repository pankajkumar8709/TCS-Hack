# Technical rules

## Stack (fixed — do not substitute)
- Python 3.10+, Flask, numpy, requests. No database server. Data in JSON files.
- Frontend: plain HTML + CSS + vanilla JS served by Flask from /static. NO build step, NO npm, NO CDN links (venue wifi may be unavailable). Draw charts/graphs with inline SVG or <canvas> by hand.
- LLM runtime: Ollama at http://localhost:11434 (already installed; model llama3.2:1b is pulled and running).
- Embedding model: nomic-embed-text via Ollama POST /api/embed ({"model": "...", "input": [..]} -> {"embeddings": [[...]]}).
  Use prefixes: "search_document: " for stored records, "search_query: " for user queries.
- Generation: Ollama POST /api/chat with stream=false, temperature 0, and "format" set to a JSON schema (fallback: "json").
- Models are configurable in config.json (EMBED_MODEL, GEN_MODEL) so we can swap to llama3.2:3b or qwen2.5:3b.

## Hard constraints
- The only network calls allowed are to localhost:11434. Nothing else.
- Cosine similarity with numpy on L2-normalised vectors. No FAISS (dataset is ~30–100 records).
- Cache embeddings in data/embeddings_cache.json keyed by sha256(model + text) so restarts are instant.
- Match/no-match decision is made ONLY from similarity scores and thresholds in config.json. Do NOT ask the small LLM to decide relevance.
- The LLM only writes explanations/project wording from retrieved records. All LLM JSON output is validated (Grounding Guard); on failure retry once, then fall back to a deterministic template built from record fields.
- Every endpoint returns JSON with {"ok": bool, ...}; errors are {"ok": false, "error": "human-readable message"}. Never leak stack traces to the UI.
- Single command start: `python run.py` (opens http://localhost:5000). Startup must pre-warm both models.
- Keep each source file under ~300 lines. Type hints and short docstrings. Pure functions where possible so they are unit-testable.

## Commands
- Run: `python run.py`
- Validate data: `python scripts/validate_data.py`
- Calibrate thresholds: `python scripts/calibrate.py`
- Tests: `python -m pytest -q`

## Workflow rules for the agent
- Work one task at a time from tasks.md; after each task run the related tests and the app smoke check, then tick the task.
- Never fabricate statistics, company claims, or dataset names. Use generic, widely known applications. Any item you are unsure of gets "verified": false and is listed in ASSUMPTIONS.md.
- Record every assumption about sample data in ASSUMPTIONS.md (the problem statement requires stating assumptions).
