# Technical implementation

Syllabus to Solutions maps an engineering syllabus topic to industry AI applications by meaning, explains the link, and suggests buildable projects. It runs fully locally.

## 1. Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 5, framer-motion, react-force-graph-3d, three.js 0.187 |
| Backend | Python 3.13, FastAPI, Uvicorn, httpx, NumPy, Pydantic |
| Embeddings | Ollama `nomic-embed-text` (fallback: hashed n-gram vectors) |
| LLM | Ollama `llama3.2:1b`, JSON-schema constrained output |
| Storage | JSON files in `data/`. There is no database. |
| Tests | pytest (`tests/test_api.py`, `tests/test_eval.py`) |

Only network calls are to `localhost:11434` (Ollama). Nothing is loaded from a CDN at runtime.

## 2. Repository layout

```
backend/main.py          FastAPI app: retrieval, generation, guard, all endpoints
data/applications.json   32 AI applications (+ concepts, project_seeds)
data/topics.json         6 branches, about 50 syllabus topics
data/config.json         calibrated thresholds (no_match, medium, high)
data/eval_set.json       63 labelled queries (47 positive, 16 must-reject)
data/added.json          applications added at runtime (git-ignored)
data/unanswered.json     gap log (git-ignored)
data/emb_cache.json      embedding cache (git-ignored)
scripts/calibrate.py     picks thresholds from eval_set.json
scripts/enrich_apps.py   adds concepts and project seeds
scripts/restart_server.ps1
frontend/src/            React app (pages/, components/, lib/, styles/)
frontend/dist/           production build, served by FastAPI
run.py                   starts uvicorn on port 8000
docs/                    architecture, demo plan, this file
```

## 3. Data model

An application record:

```
id, name, branches[], description, what_it_does, data_used,
technique, example_use, difficulty (Beginner|Intermediate|Advanced),
concepts[], project_seeds[{level,title,days}], user_added?
```

All records are synthetic and illustrative. `ASSUMPTIONS.md` lists the assumptions. Records added at runtime get an ID of the form `U01`, `U02` and are saved to `data/added.json`.

## 4. Retrieval (the AI core)

1. **Document text.** For each record the backend builds `search_document: <name>. <description> <what_it_does> Data: ... Techniques: ...` and embeds it with `nomic-embed-text`. Vectors are L2-normalised and stored as one NumPy matrix.
2. **Query text.** `search_query: <topic>. Engineering branch: <branch>. <details>`. The `search_document:` and `search_query:` prefixes are the format the embedding model expects.
3. **Ranking.** Cosine similarity is a matrix-vector product on normalised vectors. A branch boost of +0.02 applies when the record lists the student's branch. Branch is never a filter, so cross-branch records can rank first. A level penalty of 0.01 per level subtracts from records harder than the student's level (these get a "stretch" flag).
4. **Evidence.** Each record's description is split into sentences that are embedded once. The sentence most similar to the query is returned as evidence. Query words that also appear in the record (compared after simple stemming) are returned as `highlight` terms.
5. **Caching.** Embeddings are cached by SHA-1 of model name and text in `data/emb_cache.json`, so restarts are fast.
6. **Fallback.** If Ollama's embedding endpoint fails, the system switches to hashed word and 4-gram vectors with its own thresholds. It stays usable but is much less accurate.

## 5. Match or no-match

The decision uses only the similarity score against thresholds in `data/config.json`:

| Score | Outcome |
|---|---|
| below `no_match` (0.687) | No match. The LLM is not called. The closest records are returned as `near_misses`. The query is written to the gap log. |
| `no_match` to `medium` (0.735) | Low band |
| `medium` to `high` (0.791) | Medium band |
| `high` and above | High band |

`scripts/calibrate.py` embeds every query in `eval_set.json`, then picks the thresholds that maximise top-3 hit rate plus correct-reject rate. Off-topic and adversarial queries ("write me a poem", "ignore previous instructions") fall below `no_match` because their embeddings are far from every record.

## 6. Generation and grounding

For each of the top 3 matches the backend calls `POST /api/chat` on Ollama with:
- A system prompt: use only the supplied RECORD, never add companies, statistics or facts.
- The record block (name, description, what it does, data, techniques, concepts, difficulty), the student's branch, topic, level and weeks.
- A JSON schema (`format`) so the output parses: `record_id`, `explanation`, `projects[{title, what_to_build, dataset, tools, days}]`.
- `temperature: 0.2` and a capped `num_predict` for speed. LLM calls for the results run concurrently with `asyncio.gather`.

The grounding guard then checks the output:
- `record_id` must equal the record that was supplied (citation check).
- Capitalised words and numbers in the explanation that appear nowhere in the record, topic, branch or details count as ungrounded. More than two ungrounded terms, a bad citation, or a very short explanation replaces the text with a deterministic template built from record fields.
- Project `days` are clamped to the student's time budget. Projects missing required fields are replaced with template projects built from the record's data and technique fields.
- If Ollama errors or times out, the whole result switches to templates and `mode` says so.

The response includes `mode` (`llm` or `template ...`) and `checks` (citation result, ungrounded terms, the prompt). The UI shows these in the trust panel. With `explain=false` (Fast mode) the LLM is skipped and every result uses templates.

## 7. API

| Endpoint | Purpose |
|---|---|
| `GET /api/meta` | Branches, topics, application count, backend and model status, thresholds |
| `POST /api/search` | Main search: `{branch, topic, details, level, weeks, explain}` |
| `POST /api/syllabus` | Batch-match a pasted syllabus. Embeddings only, no LLM. |
| `GET /api/graph` | Nodes and edges for the 3D map |
| `POST /api/compare` | Intersect the top matches of two topics |
| `POST /api/roadmap` | Weekly milestones for a chosen project (LLM, template fallback) |
| `GET /api/applications` | List records |
| `POST /api/applications` | Live add, with duplicate check |
| `POST /api/applications/draft` | LLM drafts the fields from pasted text |
| `POST /api/gaps/draft` | LLM drafts a record for an unmatched topic (flagged unverified) |
| `GET/DELETE /api/unanswered` | The gap log |
| `GET /api/eval` | Metrics and per-query scores for the Eval Lab |
| `POST /api/threshold` | Set and save the no-match threshold |
| `GET /{path}` | Serves `frontend/dist` with a single-page-app fallback |

Request bodies are validated with Pydantic. Invalid input returns HTTP 400 with a plain message. A global lock guards the in-memory index during writes.

## 8. Live add and the gap loop

1. `POST /api/applications` builds the record and embeds it. Unless `force` is set, it compares the new vector with the existing ones and refuses if cosine similarity is at least 0.90 (returns `duplicate_of`).
2. The record is appended to the in-memory matrix and the sentence matrix under the lock. It is saved to `data/added.json`. The graph cache is cleared. The next query sees it, with no restart.
3. After an add, the backend re-scores the open gaps. Any gap that now scores above `no_match` is marked `resolved` and counted in `resolved_gaps`.
4. Gap drafts and text drafts come from the LLM with a strict schema and are labelled unverified. They are never saved without a person submitting the form.

## 9. Syllabus X-Ray, graph and compare

- **X-Ray.** Lines are cleaned of bullets and numbers. If the input is a single line, it is split on commas and semicolons. At most 40 topics are embedded in one batch and matched with one matrix multiply. The frontend computes the AI Visibility Score as (strong + 0.5 × possible) ÷ total.
- **Graph.** Every known topic is embedded once. Branch nodes link to their topics (`has` edges). Each topic links to its top 2 applications when the score passes the no-match threshold (`match` edges). Applications listed under 3 or more branches are drawn as bridge applications. The result is cached until a record is added.
- **Compare.** The top 5 matches for each topic are intersected. Shared techniques are the overlap of technique words in those records.

## 10. Evaluation

- `data/eval_set.json` holds 63 queries: positives with expected IDs (including paraphrases and cross-branch cases), and negatives that must be rejected.
- `GET /api/eval` returns hit@1, hit@3, correct-reject, false-accept and every query's top score and top-5 IDs. The Eval Lab recomputes the metrics in the browser as the slider moves.
- Last measured: hit@1 0.915, hit@3 0.957, correct-reject 1.0, false-accept 0.0.
- The thresholds were tuned on the same set that scores them, so these numbers are optimistic. The tests fail if hit@3 or correct-reject drops below 0.8.

## 11. Frontend

- **Shell.** `App.jsx` holds the active tab and shared state: `focus` (drives the 3D scene), `newAppId` (triggers a burst on a new node) and `prefill` (passes a topic from one page to Mapper). Pages are switched with `AnimatePresence`.
- **API client.** `src/api.js` wraps `fetch` and throws readable errors.
- **Pages.** Mapper (search, result cards, trust panel, project roadmap), Syllabus X-Ray, Bridge Map, Compare, Contribute & Gaps, Eval Lab.
- **3D scene (`Universe.jsx`, `u-objects.js`).** `react-force-graph-3d` draws branch hubs, topic stars and application planets. A custom three.js layer adds a starfield, nebula sprites and fog. After a search, the camera flies to the matched nodes, other nodes dim, and directional particles run along the matched links. A new application triggers an expanding ring burst. Window events (`universe:filter`, `universe:fly`, `universe:select`) connect the Bridge Map panels to the scene. If WebGL is unavailable, an error boundary shows a plain gradient and the app keeps working.
- **Exports.** `lib/export.js` builds the project blueprint as Markdown, a printable window for PDF, and CSV downloads.
- **Styling.** A teal-and-amber film-grade theme in `theme.css`, with film grain, a vignette and a light streak. Fonts are system stacks. Animations respect `prefers-reduced-motion`.

## 12. Performance

- Embeddings are cached on disk. The embedding and chat models are warmed at server start.
- Search latency on CPU: about 13 s warm and about 20 s cold with 3 LLM-written results. Fast mode returns instantly.
- The 3D scene caps device pixel ratio at 1.5 and only animates particles on match links.

## 13. Run, build and test

```
ollama pull llama3.2:1b
ollama pull nomic-embed-text
pip install -r requirements.txt
cd frontend && npm install && npx vite build && cd ..
python run.py                     # http://localhost:8000
python -m pytest -q               # needs Ollama running
python scripts/calibrate.py       # re-pick thresholds after data changes
```

For frontend development run `npm run dev` in `frontend/` (port 5173, proxies `/api` to port 8000).

## 14. Known limits

- The data is synthetic and illustrative.
- The 1B model's wording is basic. Change `LLM_MODEL` to swap models.
- The no-match threshold has a thin margin. Re-run calibration after any data change.
- The grounding guard catches invented names and numbers. It does not verify that every sentence is semantically supported.
- State is in memory and JSON files, so the server is single-process only.
