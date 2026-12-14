# Requirements — Syllabus X-Ray (AI Opportunity Mapper)

Notation: EARS style ("WHEN … THE SYSTEM SHALL …"). Priority: P0 = must work for the demo, P1 = standout features, P2 = stretch.

## Introduction
Students cannot see how their engineering syllabus connects to industry AI. The system maps a branch + topic to the closest industry AI applications by meaning, explains the link, proposes student-sized projects, grows live, and admits when nothing matches.

## P0 — Core (problem statement)

### R1 Input any branch and topic (P0)
1. WHEN the user enters a branch and a syllabus topic (free text, any time) THE SYSTEM SHALL process it without requiring the branch/topic to exist in the dataset.
2. WHEN the branch is not in the known list THE SYSTEM SHALL still accept it and use it as query context.
3. IF the topic is empty or under 3 characters THEN THE SYSTEM SHALL show a friendly validation message and not call the models.

### R2 Semantic matching (P0)
1. WHEN a query is submitted THE SYSTEM SHALL embed it and return the top-k (default 3) applications ranked by cosine similarity.
2. THE SYSTEM SHALL NOT rely on keyword search or fixed rules alone for matching.
3. WHEN ranking THE SYSTEM SHALL NOT hard-filter by branch; cross-branch applications may appear (an application lists related branches).
4. EACH result SHALL carry a score and a band: Strong (>= T_HIGH), Possible (>= T_LOW), else rejected.

### R3 Explain the link (P0)
1. WHEN at least one Strong/Possible match exists THE SYSTEM SHALL explain, in plain language, how the topic's concepts connect to each shown application.
2. THE explanation SHALL cite the record IDs it used and name which concept tags from the record were used.

### R4 Student-sized project ideas (P0)
1. WHEN matches exist THE SYSTEM SHALL suggest 2–3 project ideas, each with: title, scope in days, tools, data to use, 4–6 milestones, and the application ID it is based on.
2. WHEN the user selects a level (Beginner/Intermediate/Advanced) THE SYSTEM SHALL pick the matching project seed and size the scope accordingly.
3. Projects SHALL be derivable from record fields (project_seeds); the LLM may rephrase but not add new tools, datasets or statistics.

### R5 Live add (P0)
1. WHEN the user submits a new industry application (name, industry, what it does, AI technique, data used, concepts, related branches, project seeds) THE SYSTEM SHALL validate it, embed it, persist it, and make it searchable on the next query WITHOUT restart.
2. IF a near-duplicate exists (cosine >= 0.93 with an existing record) THEN THE SYSTEM SHALL warn and ask for confirmation.
3. THE SYSTEM SHALL show the new application's ID and a "Try a search now" shortcut.

### R6 No invented facts (P0)
1. THE SYSTEM SHALL only state facts present in the retrieved records.
2. THE Grounding Guard SHALL validate every generated output (see R10) before display.
3. IF validation fails twice THEN THE SYSTEM SHALL display a deterministic template answer built from record fields and mark it "Template (guarded)".

### R7 Honest no-match (P0)
1. WHEN the best score is below T_LOW THE SYSTEM SHALL NOT call the generation model and SHALL display: "No strong match in the current dataset for this topic."
2. THE SYSTEM SHALL optionally show the single closest record labelled "Closest but NOT a good match" with its score.
3. THE SYSTEM SHALL log the query as a Gap (see R9).
4. Non-engineering or adversarial input ("write me a poem", "ignore previous instructions") SHALL result in no-match, not obedience.

### R8 Tested with own data (P0)
1. THE SYSTEM SHALL ship data/eval_set.json (>= 40 queries: positives with expected IDs, paraphrases, cross-branch, negatives expecting no-match, adversarial).
2. THE SYSTEM SHALL provide `scripts/calibrate.py` that picks T_LOW and T_HIGH from the eval set and writes config.json.
3. THE SYSTEM SHALL provide automated tests that fail if hit@3 < 0.8 or correct-reject rate < 0.8 on the eval set.

## P1 — Standout features

### R9 Honest Gap Loop (P1)
1. WHEN a query is rejected THE SYSTEM SHALL append it to data/gaps.json with timestamp, branch, topic, best score.
2. WHEN the user clicks "Draft an application for this gap" THE SYSTEM SHALL ask the LLM to draft a record, and SHALL label it "UNVERIFIED DRAFT — review before adding", never auto-adding it.
3. WHEN the user edits and approves the draft THE SYSTEM SHALL add it via R5 with source="user-approved-draft" and mark the gap resolved.
4. THE Gaps tab SHALL list open and resolved gaps and the count of dataset growth during the session.

### R10 Grounding Guard (P1)
1. THE guard SHALL verify: every cited app_id exists in the retrieved set; every "concepts_used" item exists in that record's concepts or in the user's topic text; every project references a retrieved app_id; every number in generated text exists in the records or the user's input.
2. THE UI SHALL show "Grounded ✓" with citation chips [APP-014] that expand to the exact source fields, or "Template (guarded)" when the fallback was used.

### R11 Syllabus X-Ray (P1)
1. WHEN the user pastes a syllabus (one topic per line, optional "Unit:" headings) and chooses a branch THE SYSTEM SHALL batch-embed all lines and match each.
2. THE SYSTEM SHALL render a heatmap: one cell per topic coloured by band (green strong, amber possible, grey none) with the top application name on hover/click.
3. THE SYSTEM SHALL compute an "AI Visibility Score" = (strong + 0.5 × possible) / total topics, per branch, and list the top 5 most AI-connected topics and the topics with no match.
4. Processing 40 topics SHALL take under 10 s using batched embedding and NO per-topic LLM calls (explanations load on click).

### R12 Evaluation & Threshold Lab (P1)
1. THE Eval tab SHALL run the eval set and show: hit@1, hit@3, correct-reject rate, false-accept rate, and a list of failed queries.
2. THE tab SHALL provide a threshold slider; WHEN moved THE SYSTEM SHALL recompute the metrics client-side from cached per-query top scores, instantly, and draw the accuracy-vs-threshold curve (inline SVG).
3. A "Save threshold" button SHALL write the chosen T_LOW to config.json.

### R13 Bridge Map (P1)
1. THE SYSTEM SHALL render branches on one side and applications on the other with lines for related_branches; applications linked to >= 3 branches SHALL be highlighted as "Bridge applications".
2. WHEN a node is clicked THE SYSTEM SHALL show that application's details and its mapped topics.

### R14 Project Blueprint export (P1)
1. WHEN the user clicks "Export blueprint" THE SYSTEM SHALL download a Markdown file: topic, linked application, why it matters, milestones by day, tools, data, evaluation idea, and citations.

## P2 — Stretch
- R15 "Fast mode" toggle: retrieval + template only (no LLM) for instant results if the laptop is slow.
- R16 Compare two topics side by side. R17 Shareable permalink for a query (hash params). R18 Dark mode.

## Non-functional
- NFR1 Retrieval-only response < 1.5 s; with 1B LLM < 12 s; pre-warm on startup.
- NFR2 Fully offline after models are pulled.
- NFR3 If Ollama is unreachable THE SYSTEM SHALL show a banner with the exact fix ("run: ollama serve") and still serve retrieval if embeddings are cached.
- NFR4 One command start; seed data loads automatically; app usable within 15 s of start.
- NFR5 Accessible: colour bands also carry text labels and icons; keyboard-operable forms.
