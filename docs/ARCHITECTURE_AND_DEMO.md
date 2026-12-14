# Syllabus to Solutions: architecture and demo plan

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser: React + Vite"]
    UI["Pages: Mapper, X-Ray, Bridge Map,\nCompare, Contribute & Gaps, Eval Lab"]
    U3D["3D Universe\nreact-force-graph-3d / three.js"]
    EXP["Exports: Markdown, PDF, CSV"]
  end
  subgraph API["FastAPI backend (port 8000)"]
    R["Retrieval\ncosine similarity + branch boost"]
    G["Grounding guard\ncitation check, invented-term check,\ntemplate fallback"]
    TH["Thresholds\nno-match / medium / high"]
    ADD["Live add\nembed, dedupe check, persist, gap resolve"]
    EV["Eval + calibration"]
  end
  subgraph Local["Local models (Ollama, offline)"]
    EMB["nomic-embed-text\nembeddings"]
    LLM["llama3.2:1b\nwording only"]
  end
  subgraph Data["JSON files"]
    APPS["applications.json\n32 AI applications"]
    TOP["topics.json\n6 branches"]
    CFG["config.json, eval_set.json,\nadded.json, unanswered.json,\nemb_cache.json"]
  end
  UI -->|REST /api| R
  U3D -->|/api/graph| R
  R --> EMB
  R --> TH
  TH -->|match| G
  TH -->|no match| ADD
  G --> LLM
  ADD --> EMB
  R --- APPS
  ADD --- APPS
  EV --- CFG
  R --- TOP
  UI --> EXP
```

### Request flow (one search)
1. Student picks a branch and types a topic.
2. The backend embeds the query with `nomic-embed-text` and ranks all applications by cosine similarity (branch is a small boost, never a filter).
3. A threshold on the score decides match or no-match. The LLM never decides relevance.
4. For matches, the LLM writes the link explanation and project ideas from the retrieved records only.
5. The grounding guard checks the citation and flags invented terms. On failure it switches to a template built from the record.
6. The 3D universe flies to the matched applications. A no-match is logged as a gap.

## Demo plan (about 5 minutes)

| Time | Show | Say |
|---|---|---|
| 0:00 | Home screen and status pill | Students hear that AI matters but can't see the link from a syllabus. This app maps a topic to real AI applications and to projects they can build. It runs fully on a local model. |
| 0:30 | Mechanical + "Vibration analysis" | Matching is by meaning (embeddings), not keywords. Point out the confidence band, the highlighted evidence and the "Grounded ✓" badge. Open one project and its roadmap. |
| 1:30 | Civil + "how electric grids detect short circuits" | Branch is not a filter. It finds the Electrical fault-detection application, tagged as cross-branch. |
| 2:00 | Civil + "Chain and compass surveying" | The honest case. It says "No strong match in the current dataset" and shows the closest item labelled as NOT a good match. |
| 2:30 | Contribute: add "Land survey with drone mapping" | New applications can be added while it runs. Search the same topic again and it now matches. The gap is marked resolved. |
| 3:15 | Syllabus X-Ray: paste the Chemical sample syllabus | One screen shows the AI Visibility Score and which topics link to AI. Click a green cell to open it in Mapper. |
| 3:50 | Bridge Map (3D) | Applications that span 3 or more branches show that AI is a cross-branch skill. |
| 4:20 | Eval Lab: drag the threshold slider | We tested on our own 63 queries. Hit@3 is 96% and off-topic rejection is 100%. The slider shows how the no-match line is chosen. |
| 4:45 | Close | AI is central, answers are grounded, it admits gaps, and it grows. |

## Likely questions
- **Why not keyword search?** It fails on paraphrases. The grid short-circuit query shares no keywords with the matched record.
- **How do you stop invented facts?** The model only sees the retrieved records, citations are validated, unknown terms are flagged, and a template replaces any failing answer.
- **Why a 1B local model?** Privacy, offline use and no API cost. The model name is configurable.
- **Is the data real?** It is synthetic and illustrative, and the app says so. See `ASSUMPTIONS.md`.
- **Threshold tuned on the eval set?** Yes, so the metrics are optimistic. The Eval Lab shows the trade-off openly.

## Before going on stage
- Run one warm-up search. The first search takes 13 to 20 seconds on CPU.
- Use Fast mode if the laptop is slow.
- Click through every screen once.
- Keep the "Land survey" text ready to paste.
- If the 3D scene fails to render, the app falls back to a gradient background and everything else still works.
