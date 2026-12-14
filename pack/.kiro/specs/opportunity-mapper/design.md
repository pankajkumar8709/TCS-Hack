# Design — Syllabus X-Ray

## 1. Architecture
Browser (vanilla JS) <-> Flask JSON API <-> {in-memory vector store + JSON files} and Ollama (localhost:11434).

Match pipeline (POST /api/match):
1. validate input -> 2. embed query ("search_query: branch: {b}. topic: {t}") -> 3. cosine vs all application vectors ->
4. band top-k using config thresholds -> 5. IF best < T_LOW: log gap, return no_match (NO LLM) ->
6. ELSE build context from top matches (<= 3 records) -> 7. generate JSON (link explanations + projects) with schema ->
8. Grounding Guard validate (retry once, then template) -> 9. respond.

Why this design: the small LLM never decides relevance (unreliable at 1B); embeddings + calibrated thresholds do. The LLM only phrases grounded text; the guard enforces it.

## 2. Data models (JSON)

### applications.json (array)
```json
{
  "id": "APP-001",
  "name": "Predictive maintenance of rotating machinery",
  "industry": "Manufacturing / Energy",
  "what_it_does": "Uses sensor data such as vibration and temperature to detect early signs of machine faults so repairs can be planned before breakdown.",
  "ai_technique": "Anomaly detection, time-series classification",
  "data_used": "Vibration, temperature and current signals from sensors",
  "concepts": ["vibration analysis", "fatigue", "bearings", "condition monitoring", "fault frequency", "signal processing"],
  "related_branches": ["Mechanical", "Electrical", "Chemical"],
  "student_level": "intermediate",
  "project_seeds": [
    {"level": "beginner", "title": "...", "scope_days": 4, "tools": ["Python","scikit-learn"], "data": "public bearing vibration dataset (e.g. CWRU) — verify availability", "milestones": ["..."]},
    {"level": "intermediate", "title": "...", "scope_days": 10, "tools": [...], "data": "...", "milestones": [...]},
    {"level": "advanced", "title": "...", "scope_days": 21, "tools": [...], "data": "...", "milestones": [...]}
  ],
  "source": "team-authored", "verified": true
}
```
### branches_topics.json
`{"branches":[{"name":"Mechanical","topics":[{"id":"MECH-03","title":"Vibration analysis and balancing","description":"optional 1-2 lines"}]}]}`
### gaps.json: `[{"id","ts","branch","topic","best_score","best_app_id","status":"open|resolved","resolved_app_id"}]`
### config.json
`{"EMBED_MODEL":"nomic-embed-text","GEN_MODEL":"llama3.2:1b","T_LOW":0.0,"T_HIGH":0.0,"TOP_K":3,"FAST_MODE":false,"DUP_THRESHOLD":0.93}`
(T_LOW/T_HIGH are overwritten by scripts/calibrate.py; ship with sensible defaults after calibration.)

## 3. Retrieval details
- Document text for embedding: `"search_document: {name}. {what_it_does} Technique: {ai_technique}. Data: {data_used}. Concepts: {', '.join(concepts)}. Industry: {industry}."`
- Query text: `"search_query: {topic}. Engineering branch: {branch}."` (if topic has a description in dataset, append it).
- Optional small re-rank bonus (+0.02, capped) when the query branch is in related_branches. Keep it tiny so cross-branch discovery still works. Make the bonus a config value.
- Vectors L2-normalised; store as float32 numpy matrix rebuilt on add (append row; no full rebuild).
- Bands: Strong >= T_HIGH, Possible >= T_LOW, else None.
- Calibration: sweep T on eval_set. T_LOW = threshold maximising F1 for accept(positive)/reject(negative). T_HIGH = smallest threshold where top-1 precision >= 0.9 on positives.

## 4. Generation
System prompt (short; 1B models follow short prompts better):
```
You connect an engineering syllabus topic to industry AI applications.
Use ONLY the RECORDS below. Do not add facts, numbers, tools or datasets that are not in the records.
If unsure, say less. Cite record ids. Write for a second-year student. Be concise.
```
User prompt: `TOPIC: ... BRANCH: ... LEVEL: ... RECORDS: [id, name, what_it_does, ai_technique, data_used, concepts, project_seeds for LEVEL]`
JSON schema for output:
```json
{"summary":"1-2 sentences",
 "links":[{"app_id":"APP-001","why":"2-3 sentences","concepts_used":["..."]}],
 "projects":[{"based_on":"APP-001","title":"...","scope_days":0,"tools":["..."],"data":"...","milestones":["..."],"why_buildable":"1 sentence"}]}
```
Temperature 0, num_predict capped (~600), keep_alive "30m".

## 5. Grounding Guard (guard.py)
validate(output, retrieved_records, user_topic) -> (ok, problems[])
- app_id in retrieved ids (links and projects).
- concepts_used ⊆ record.concepts ∪ tokens of user topic (case-insensitive, allow stem/plural match).
- project tools ⊆ record tools for some seed ∪ small allowed generic set {"Python","Jupyter","Git"}; project data string must be a substring/near-match of a seed's data.
- every digit-bearing token in text exists in records or user input.
- non-empty fields, lengths sane.
On fail: retry once with "Previous output broke these rules: {problems}. Fix." On second fail: template_answer(records, level) built purely from fields; badge "Template (guarded)".
Return `grounding: {"status":"grounded|template","checked":[...],"problems":[...]}`.

## 6. API contract (build both sides against this)
| Method | Path | Body / Query | Response (ok:true) |
|---|---|---|---|
| GET | /api/health | – | {ollama:bool, models:{embed:bool,gen:bool}, counts:{apps,topics}} |
| GET | /api/branches | – | {branches:[{name,topics:[{id,title}]}]} |
| POST | /api/match | {branch,topic,level?,fast?} | {status:"match"\|"no_match", results:[{app_id,name,score,band,matched_concepts,source_fields}], closest?:{...}, summary, links, projects, grounding, timings} |
| POST | /api/syllabus | {branch,text} | {cells:[{line,topic,best_app_id,best_name,score,band}], visibility:{score,strong,possible,none,total}, top_topics:[...], unmatched:[...]} |
| GET | /api/applications | – | {applications:[...]} |
| POST | /api/applications | record (no id) {confirm_duplicate?} | {id, duplicate_of?} (409-style ok:false + duplicate info if near-dup and not confirmed) |
| GET | /api/gaps | – | {gaps:[...], stats:{open,resolved,added_this_session}} |
| POST | /api/gaps/draft | {gap_id} | {draft:{...record fields}, flag:"UNVERIFIED"} |
| POST | /api/gaps/resolve | {gap_id, record} | {id} (adds app, marks gap resolved) |
| GET | /api/eval | – | {per_query:[{q,expected,top_id,top_score,top3_ids,is_negative}], metrics at current thresholds} |
| POST | /api/config | {T_LOW?,T_HIGH?} | {config} |
| GET | /api/graph | – | {branches:[...], apps:[{id,name,branches,bridge:bool}], edges:[[branch,app_id]]} |
| POST | /api/export | {branch,topic,level,app_id} | text/markdown download |

## 7. Frontend (single page, 5 tabs)
1. Mapper: branch combobox (typeable), topic input with datalist of known topics, level segmented control, Fast-mode toggle. Result: band badge, ranked cards with score bar + band text, "Why it links" paragraph, concept chips (highlight matched), project cards, Grounded badge + citation chips, "Export blueprint". No-match state: calm grey card, honest copy, closest-but-weak, "Help us grow the dataset" button -> prefilled Contribute form.
2. Syllabus X-Ray: textarea + branch + "X-Ray it" -> heatmap grid + Visibility gauge + lists.
3. Bridge Map: SVG two-column graph, bridge nodes highlighted.
4. Contribute & Gaps: add-application form with live validation + duplicate warning; Gaps list with Draft/Approve flow; counter "dataset grew +N".
5. Eval Lab: run button, metrics tiles, threshold slider, SVG curve, failed-queries table.
Visual style: clean, large type, one accent colour, band colours green/amber/grey with icons+text (accessible), skeleton loaders, a top status pill showing Ollama OK / models loaded / N applications.
Header shows a small live counter "Applications: N" that visibly increments on live add (great for the demo).

## 8. Error handling & resilience
- Ollama down: banner + retrieval from cached embeddings still works; generation falls back to template.
- Slow generation: show retrieval results instantly, stream the explanation section in after (two-step UI: /api/match returns retrieval first when `phase=retrieve`, then call again with `phase=explain`). If this is too complex for time, keep single call + skeleton loader.
- All user text is escaped before insertion into the DOM (prevent HTML injection from user-added records).
- Prompt-injection safety: user topic is passed inside delimited fields; guard rejects outputs referencing ids/tools outside the records.

## 9. Testing
- Unit: band_for, cosine search ordering, guard accept/reject cases, syllabus parsing, duplicate detection.
- Integration: /api/match positive, negative (no LLM call asserted via mock), live-add then match finds new record, gap logging.
- Eval gate: pytest fails if hit@3 < 0.8 or correct-reject < 0.8.
