"""Calibrate no_match / medium / high thresholds on data/eval_set.json with real embeddings."""
import asyncio, json, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
import numpy as np
from backend import main as m


async def run():
    if await m.emb.detect() != "ollama":
        sys.exit("Ollama embeddings unavailable; refusing to calibrate on hash fallback")
    await m.store.build()
    per = await m.compute_eval()
    m.emb.save()
    scores = sorted({p["top_score"] for p in per})
    cands = [(a + b) / 2 for a, b in zip(scores, scores[1:])]
    best = None
    for th in cands:
        met, _ = m.eval_metrics(per, th)
        obj = met["hit3"] + met["correct_reject"]
        if best is None or obj > best[0] + 1e-9:
            best = (obj, [th], met)
        elif abs(obj - best[0]) <= 1e-9:
            best[1].append(th)
    obj, ths, met = best
    th = round(float(np.median(ths)), 4)
    met, failed = m.eval_metrics(per, th)
    hits = sorted(p["top_score"] for p in per if p["expected"] and p["top_score"] >= th)
    medium = round(float(np.percentile(hits, 35)), 4) if hits else th + 0.03
    high = round(float(np.percentile(hits, 70)), 4) if hits else th + 0.08
    medium = max(medium, round(th + 0.01, 4)); high = max(high, round(medium + 0.01, 4))
    cfg = {"no_match": th, "medium": medium, "high": high}
    (m.DATA / "config.json").write_text(json.dumps(cfg, indent=1))
    print("optimal plateau:", round(min(ths), 4), "-", round(max(ths), 4))
    print("thresholds:", cfg)
    print("metrics:", met)
    for p in failed:
        print("FAIL", p["kind"], p["branch"], "|", p["topic"], "| exp", p["expected"], "| top", p["top_score"], p["top_ids"][:3])

asyncio.run(run())
