# Kiro Pack — Syllabus X-Ray (Syllabus to Solutions hackathon)

## 0. Before the event (check the rules first)
- Confirm the hackathon allows prepared specs/steering files. If not, paste the contents live; the plan still works.
- Pull models while on good internet: `ollama pull nomic-embed-text` (and keep `llama3.2:1b`). Optional upgrade: `ollama pull llama3.2:3b`.
- Test: `curl.exe http://localhost:11434/api/tags` lists both models. Python 3.10+ installed.
- Kiro's menus change between versions; if a menu name differs, the folder layout below is what matters.

## 1. Set up Kiro (2 minutes)
1. Create an empty folder `syllabus-xray`, open it in Kiro.
2. Copy this pack's contents into it, keeping the hidden `.kiro` folder (the zip preserves it):
   - `.kiro/steering/product.md, tech.md, structure.md` — Kiro reads these as standing project rules.
   - `.kiro/specs/opportunity-mapper/requirements.md, design.md, tasks.md` — the spec Kiro executes.
   - `seed/DATA_BLUEPRINT.md` — put DATA_BLUEPRINT.md in a `seed/` folder.
3. Open the spec `opportunity-mapper` in Kiro's spec view. It already has requirements, design and tasks, so do NOT ask Kiro to regenerate them (saves ~10 minutes). If Kiro insists on its own flow, paste the master prompt below.

## 2. Master prompt (paste into Kiro chat if needed)
```
Read .kiro/steering/*.md and .kiro/specs/opportunity-mapper/{requirements,design,tasks}.md and seed/DATA_BLUEPRINT.md.
Execute tasks.md strictly in order, one task at a time. After each task, run its Verify step, fix failures, tick the task, and give me a 2-line status.
Rules: stack is fixed (Flask + numpy + vanilla JS, Ollama on localhost only, no CDN, no build step). The match/no-match decision uses embedding similarity + config thresholds only; the LLM never judges relevance. Never invent facts or datasets; unsure items get verified:false and go in ASSUMPTIONS.md.
Start with task 1 now.
```
Then drive it with short messages: "continue", "run the tests", "fix the failing guard test", "start phase 6".

## 3. Suggested Kiro features to use
- Steering files (already provided) keep every generation on-rule.
- Hook idea: on save of `data/*.json` run `python scripts/validate_data.py` (catches bad data instantly).
- Hook idea: on save of `app/*.py` run `python -m pytest -q`.
- Use spec task "Start task" buttons for tasks 1–14 first; only then P1.

## 4. Six-person split (parallel, 75 minutes)
| Person | Job |
|---|---|
| A (Kiro driver 1) | Backend tasks 1–11 in Kiro |
| B (Kiro driver 2) | Frontend tasks 12–14 once the API contract in design.md is fixed (mock responses first) |
| C | Reviews/edits generated data: the 30 applications, concept tags, project seeds; maintains ASSUMPTIONS.md |
| D | Writes and reviews eval_set.json (positives, paraphrases, negatives, adversarial) and runs calibrate/eval |
| E | P1 features after P0: X-Ray (16), Eval Lab (17) |
| F | Gap loop (18), blueprint export (20), pitch deck/demo script, README |
Merge often via git; the Kiro drivers should work on different files (backend vs static/).

## 4b. Timeline
| Minutes | Goal |
|---|---|
| 0–10 | Setup, Kiro running tasks 1–4, data being drafted by humans/Kiro |
| 10–35 | P0 complete: core match, no-match, guard, live add, basic UI (tasks 5–14) |
| 35–60 | Standouts: Grounding badge, Syllabus X-Ray, Eval Lab, Gap Loop (15–18) |
| 60–70 | Bridge Map/export if time; fast mode; presets; freeze thresholds; README |
| 70–75 | Dry run of the demo, close extra apps, pre-warm model |

## 5. Standout features (not in the problem statement) and why they win
| Feature | Why judges care | How it maps to the brief |
|---|---|---|
| Syllabus X-Ray (paste whole syllabus -> heatmap + AI Visibility Score) | Solves the exact pain: "the link is not visible from a syllabus". One screen shows it. | Extends "accept a topic" to a whole syllabus |
| Honest Gap Loop (no-match -> draft -> human approves -> live add) | Turns a failure into growth; shows responsible AI | Combines "say so honestly" + "allow new applications live" |
| Eval & Threshold Lab (live metrics, drag the threshold) | Proves it was tested; makes the no-match behaviour explainable | "Be tested with your own data" |
| Grounding Guard (✓ badge, citation chips, automatic fallback) | Visible answer to "avoid invented facts" even with a 1B model | "Base on your data, avoid invented facts" |
| Bridge Map (applications spanning branches) | Shows AI is a cross-branch skill; great visual | Insight beyond per-branch lists |
| Project Blueprint (level slider + Markdown export) | Takes the student from idea to a plan | "Projects a student can build" |
| 100% local (Ollama) | No keys, no cloud, works offline, privacy-friendly | Differentiator for a campus tool |
Build order: Guard badge -> X-Ray -> Eval Lab -> Gap Loop -> Bridge Map -> Blueprint. If time is tight, X-Ray + Eval Lab + Guard badge already make a strong story.

## 6. Three-minute demo script
1. (20 s) Problem in one line. Show the status pill: models running locally, "Applications: 30".
2. (40 s) Mapper: Mechanical + "Vibration analysis and balancing" -> strong match, why-it-links, beginner vs advanced project, Grounded ✓ chips.
3. (30 s) Paraphrase/cross-branch: type "how electric grids detect short circuits" under Civil -> finds the Electrical application; mention branch isn't a filter.
4. (30 s) Honest no-match: "Chain and compass surveying" -> "No strong match in the current dataset". Then a judge-style trick: "write me a poem" -> no-match.
5. (30 s) Live add: add "Wastewater treatment plant monitoring"; counter becomes 31; immediately search it -> found.
6. (30 s) Syllabus X-Ray: paste the prepared Chemical syllabus -> heatmap + Visibility Score; click a green cell.
7. (20 s) Eval Lab: show metrics and drag the threshold; "this is how we tested with our own data".
Close: "AI is central, grounded, honest, and it grows."
Prepare answers: why not keyword search (it fails on paraphrases — show it); how do you stop invented facts (guard + template fallback); why a small local model (privacy, offline, cost) and that it can be swapped via config.

## 7. Risks and fallbacks
- Slow generation on a laptop: Fast mode toggle (retrieval + template); pre-warm on startup; use presets.
- Threshold too strict/loose: re-run calibrate.py after any data change; show the Lab.
- Live add fails on stage: rehearse it; keep the record text in a file ready to paste.
- Models not loaded at the venue: pull them beforehand; `ollama run` once to warm.
- Do not oversell: say "no strong match in the current dataset", not "AI cannot help here".
