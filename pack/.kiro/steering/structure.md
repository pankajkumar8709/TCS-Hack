# Project structure

```
syllabus-xray/
├─ run.py                      # entry: loads config, warms models, starts Flask
├─ config.json                 # models, thresholds (T_LOW, T_HIGH), top_k, fast_mode
├─ ASSUMPTIONS.md              # data assumptions (required by the problem statement)
├─ app/
│  ├─ __init__.py              # Flask app factory, registers routes
│  ├─ ollama_client.py         # embed(), embed_batch(), chat_json(), health()
│  ├─ store.py                 # load/save topics, applications, gaps; in-memory matrix; add_application()
│  ├─ retrieval.py             # build_doc_text(), search(), band_for(score)
│  ├─ generation.py            # prompts, JSON schemas, generate_link_and_projects()
│  ├─ guard.py                 # Grounding Guard validation + template fallback
│  ├─ syllabus.py              # parse pasted syllabus, batch match, coverage + visibility score
│  ├─ gaps.py                  # log gaps, draft application (flagged unverified), resolve
│  ├─ evaluation.py            # run eval set, metrics, threshold sweep data
│  ├─ graph.py                 # branch<->application bridge data
│  ├─ export.py                # project blueprint markdown
│  └─ routes.py                # all /api/* endpoints
├─ data/
│  ├─ branches_topics.json
│  ├─ applications.json
│  ├─ eval_set.json
│  ├─ gaps.json                # runtime, created on first gap
│  └─ embeddings_cache.json    # runtime cache
├─ static/
│  ├─ index.html               # tabs: Mapper | Syllabus X-Ray | Bridge Map | Contribute & Gaps | Eval Lab
│  ├─ app.js  ├─ styles.css
├─ scripts/ validate_data.py, calibrate.py
└─ tests/ test_retrieval.py, test_guard.py, test_api.py
```
