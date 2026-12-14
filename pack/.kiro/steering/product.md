# Product: Syllabus X-Ray — AI Opportunity Mapper for Every Engineering Branch

## Context
Hackathon: "Syllabus to Solutions" (TCS Technology Day, team of 6, 75 minutes, live demo).
Problem: students in every engineering branch hear "AI will matter" but cannot see how it connects to what they study.
Goal: a dynamic web app where a student gives a branch + syllabus topic and gets (a) the industry AI applications closest in MEANING,
(b) an explanation of the link, (c) buildable student project ideas. It must grow while running and be honest when nothing matches.

## Non-negotiable behaviours (judges will test these live)
1. AI is central: matching is by embeddings (semantic), never keyword-only or fixed rules.
2. Accepts ANY branch + topic at runtime, including ones never seen before.
3. Explains WHY a topic links to an application, using only retrieved records.
4. Suggests project ideas sized for a student (days to weeks, free data, laptop).
5. New industry applications can be added while the app runs and are searchable on the very next query, no restart.
6. Never invents facts. Every claim traces to a record ID in our dataset.
7. Says honestly "no good match in the current dataset" when similarity is low. Never forces a match.
8. Is tested with our own data (built-in evaluation page).

## Standout features (not in the problem statement) — build in this priority order after the core works
- S1 Syllabus X-Ray: paste a WHOLE syllabus, get a heatmap showing which topics connect to AI and an "AI Visibility Score" per branch.
- S2 Honest Gap Loop: a no-match is logged as a Gap; one click drafts an application (clearly flagged UNVERIFIED), a human edits/approves, it is added live. The app learns from its own failures.
- S3 Evaluation & Threshold Lab: live page that runs our test set and lets you drag the match threshold to see accuracy vs false-accept trade-off. Proves "tested with own data".
- S4 Grounding Guard: every output is machine-checked against the retrieved records; UI shows a "Grounded ✓" badge and citation chips with record IDs.
- S5 Bridge Map: shows applications that connect multiple branches (e.g. predictive maintenance touches Mechanical, Electrical, Civil, Chemical).
- S6 Project Blueprint: level slider (Beginner/Intermediate/Advanced) and a one-click Markdown export of a project plan with milestones.
- Selling point: runs 100% locally (Ollama). No API key, no cloud, works without internet.

## Tone and UI copy
- Friendly, student-facing, short sentences. Confidence labels: Strong match / Possible match / No good match.
- No-match copy must say "No strong match in the current dataset" (NOT "AI has no use here"). Offer: "Help us grow the dataset" button.
- Never show a score without a plain-language band label next to it.
