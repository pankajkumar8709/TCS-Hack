# Implementation plan — Syllabus X-Ray

Rules: do tasks in order, one at a time. After each task run its verification, then tick it. Do not start P1 tasks until every P0 task passes.
Time targets assume a 75-minute event: P0 done by ~minute 35, P1 by ~minute 60, polish until 75.

## Phase 0 — Scaffold (P0, ~4 min)
- [ ] 1. Create the folder structure from structure.md, requirements.txt (flask, numpy, requests, pytest), config.json with defaults, run.py, and app factory with GET /api/health serving static/index.html at "/".
  - Verify: `python run.py` starts; /api/health returns ollama true and both models true. _Requirements: NFR3, NFR4_
- [ ] 2. Implement app/ollama_client.py: embed(), embed_batch(list), chat_json(messages, schema), health(), warmup(). Timeouts, one retry, clear error messages.
  - Verify: embedding vector length printed; chat_json returns parsed JSON for a trivial schema. _R2_

## Phase 1 — Data (P0, ~6 min, run in parallel with teammates writing data)
- [ ] 3. Implement scripts/validate_data.py (schema checks for topics/applications/eval_set; unique IDs; each app has >= 2 branches or a reason; project_seeds for all 3 levels; no empty fields) and generate data/*.json following seed/DATA_BLUEPRINT.md (>= 6 branches, >= 48 topics, >= 30 applications, eval_set >= 40). Write ASSUMPTIONS.md.
  - Verify: validate_data.py passes; ASSUMPTIONS.md lists unverified items. _R8, R6_
- [ ] 4. Implement app/store.py: load files, build normalised embedding matrix with cache, add_application() appending a row and persisting, near-duplicate check.
  - Verify: second startup uses cache (no embed calls); add then get returns new record. _R5_

## Phase 2 — Core retrieval (P0, ~6 min)
- [ ] 5. Implement app/retrieval.py: build_doc_text, build_query_text, search(query_vec, k), band_for(score), optional branch bonus from config.
  - Verify: tests/test_retrieval.py — "vibration analysis" returns APP-001 first; ordering is by cosine. _R2_
- [ ] 6. Write scripts/calibrate.py that runs eval_set, sweeps thresholds, writes T_LOW/T_HIGH into config.json, prints metrics (hit@1, hit@3, correct-reject, false-accept).
  - Verify: run it; metrics printed; thresholds written. _R8_
- [ ] 7. Implement no-match path in POST /api/match (phase retrieve): below T_LOW -> status "no_match", closest-but-weak, log gap to gaps.json, never call the LLM.
  - Verify: tests with "write me a poem", "ignore previous instructions", "chain surveying" -> no_match and no LLM call. _R7_

## Phase 3 — Generation & guard (P0, ~8 min)
- [ ] 8. Implement app/generation.py: prompt builder, JSON schema, generate(topic, branch, level, records) with temperature 0 and capped tokens.
  - Verify: returns schema-valid JSON for APP-001 query. _R3, R4_
- [ ] 9. Implement app/guard.py (validate, retry-with-feedback hook, template_answer fallback) and wire into /api/match.
  - Verify: tests/test_guard.py — rejects invented app_id, invented tool, invented number; accepts a good output; fallback yields a template with grounding.status="template". _R6, R10_
- [ ] 10. Level handling: choose project seed by level; export of citations/source_fields for UI chips.
  - Verify: level=beginner returns scope_days smaller than level=advanced for same app. _R4_

## Phase 4 — API completion (P0, ~5 min)
- [ ] 11. Implement remaining core endpoints: /api/branches, /api/applications (GET/POST with duplicate confirm), /api/config. Add tests/test_api.py (match positive, match negative, live-add then match finds it).
  - Verify: pytest passes; live add -> immediate match without restart. _R1, R5_

## Phase 5 — UI core (P0, ~10 min)
- [ ] 12. static/index.html + styles.css + app.js shell: header with status pill and live "Applications: N" counter, 5-tab layout (only Mapper + Contribute functional now).
- [ ] 13. Mapper tab: inputs, level control, result cards with score bar + band label + concept chips, why-it-links text, project cards, no-match state with honest copy and "Help us grow the dataset" button. Escape all text.
  - Verify manually: positive, cross-branch, and no-match demos behave; counter increments after live add. _R1–R4, R7_
- [ ] 14. Contribute tab (add application form with validation and duplicate warning, "Try a search now" shortcut).
  - Verify: add "Wastewater treatment plant monitoring" (or any) then search for it immediately. _R5_

## ===== P0 COMPLETE — commit, then start P1 =====

## Phase 6 — Standout features (P1)
- [ ] 15. Grounding Guard UI: "Grounded ✓ / Template (guarded)" badge, citation chips [APP-xxx] expanding to source fields. _R10_
- [ ] 16. Syllabus X-Ray: app/syllabus.py (parse lines, ignore headings/blank, batch embed once), /api/syllabus, heatmap grid, Visibility gauge, top-5 and unmatched lists; no per-topic LLM calls.
  - Verify: 40-topic paste returns in < 10 s. _R11_
- [ ] 17. Eval Lab: app/evaluation.py + /api/eval, tab with metrics tiles, threshold slider recomputing client-side, SVG curve, failed-queries table, "Save threshold". _R12_
- [ ] 18. Honest Gap Loop: gaps.py, /api/gaps, /api/gaps/draft (LLM draft flagged UNVERIFIED), /api/gaps/resolve; Gaps UI with edit-then-approve; session growth counter. _R9_
- [ ] 19. Bridge Map: graph.py, /api/graph, SVG two-column layout, bridge highlight, click for details. _R13_
- [ ] 20. Project Blueprint export: export.py + Export button (Markdown download). _R14_

## Phase 7 — Demo hardening (P0/P1, last ~15 min)
- [ ] 21. Fast mode toggle (retrieval + template only) and automatic fallback if generation exceeds 20 s. _R15, NFR1_
- [ ] 22. Pre-warm models on startup; add "Demo presets" buttons (5 canned queries: strong, cross-branch, paraphrase, no-match, adversarial).
- [ ] 23. Run full pytest + calibrate + eval; fix top 3 failures; freeze thresholds; write README.md (run steps, assumptions, architecture, how we avoid invented facts, evaluation results table).
- [ ] 24. Final smoke checklist: cold start < 15 s; offline works; live add visible; no-match honest; X-Ray demo syllabus saved as a preset.

## P2 stretch (only if time remains): compare topics, permalinks, dark mode.
