"""Syllabus to Solutions: AI opportunity mapper.

Retrieval: Ollama embeddings (nomic-embed-text) with hashed n-gram fallback.
Generation: local Ollama LLM, grounded on retrieved records only, with
citation / invented-term validation and template fallbacks.
"""
import asyncio
import hashlib
import json
import os
import re
import threading
import time
from pathlib import Path

import httpx
import numpy as np
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from backend import auth as _auth
from backend.auth import audit, get_optional_user, has_perm, require_admin, require_permission, require_user  # noqa: F401 (old helpers stay exported)

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
DIST = ROOT / "frontend" / "dist"
OLLAMA = os.getenv("OLLAMA_URL", "http://localhost:11434")
LLM_MODEL = os.getenv("LLM_MODEL", "llama3.2:1b")
EMB_MODEL = os.getenv("EMB_MODEL", "nomic-embed-text")
BRANCHES = ["Mechanical", "Civil", "Electrical", "Electronics", "Chemical", "Computer"]
LEVELS = {"Beginner": 1, "Intermediate": 2, "Advanced": 3}

# Score thresholds per embedding backend (calibrated with scripts/calibrate.py -> data/config.json)
THRESH = {
    "ollama": {"no_match": float(os.getenv("NO_MATCH", 0.55)), "medium": 0.62, "high": 0.70},
    "hash": {"no_match": 0.12, "medium": 0.20, "high": 0.30},
}
CONFIG = DATA / "config.json"


def load_config():
    if CONFIG.exists():
        try:
            c = json.loads(CONFIG.read_text())
            for k in ("no_match", "medium", "high"):
                if k in c:
                    THRESH["ollama"][k] = float(c[k])
        except Exception:
            pass


load_config()

STOP = set("""the and for with that this from into over their these those are was were been being have has had not but you your
about also such than then them they which what when where while will would can could should may might use used using uses one two
based across within without more most some any each other onto out via per its it's all""".split())


# ----------------------------------------------------------------- embeddings
class Embedder:
    def __init__(self):
        self.backend = "hash"
        self.cache_file = DATA / "emb_cache.json"
        self.cache = {}
        if self.cache_file.exists():
            try:
                self.cache = json.loads(self.cache_file.read_text())
            except Exception:
                self.cache = {}
        self.dirty = False

    def _key(self, t):
        return hashlib.sha1((EMB_MODEL + "|" + t).encode()).hexdigest()

    @staticmethod
    def _hash_vec(t, dim=768):
        v = np.zeros(dim, dtype=np.float32)
        t = t.lower()
        words = re.findall(r"[a-z0-9]+", t)
        feats = words + [w[i:i + 4] for w in words for i in range(max(1, len(w) - 3))]
        for f in feats:
            v[int(hashlib.md5(f.encode()).hexdigest(), 16) % dim] += 1.0
        n = np.linalg.norm(v)
        return v / n if n else v

    async def detect(self):
        try:
            async with httpx.AsyncClient(timeout=60) as c:
                r = await c.post(f"{OLLAMA}/api/embed", json={"model": EMB_MODEL, "input": ["ping"], "keep_alive": "30m"})
                r.raise_for_status()
            self.backend = "ollama"
        except Exception:
            self.backend = "hash"
        return self.backend

    async def embed(self, texts):
        out = [None] * len(texts)
        todo = []
        for i, t in enumerate(texts):
            k = self._key(t)
            if self.backend == "ollama" and k in self.cache:
                out[i] = np.array(self.cache[k], dtype=np.float32)
            else:
                todo.append(i)
        if todo:
            if self.backend == "ollama":
                try:
                    async with httpx.AsyncClient(timeout=120) as c:
                        for s in range(0, len(todo), 16):
                            idx = todo[s:s + 16]
                            r = await c.post(f"{OLLAMA}/api/embed", json={"model": EMB_MODEL, "input": [texts[i] for i in idx],
                                                                          "keep_alive": "30m"})
                            r.raise_for_status()
                            for i, e in zip(idx, r.json()["embeddings"]):
                                v = np.array(e, dtype=np.float32)
                                v /= np.linalg.norm(v) or 1
                                out[i] = v
                                self.cache[self._key(texts[i])] = v.round(5).tolist()
                                self.dirty = True
                except Exception:
                    self.backend = "hash"
                    return await self.embed(texts)
            else:
                for i in todo:
                    out[i] = self._hash_vec(texts[i])
        return np.vstack(out)

    def save(self):
        if self.dirty:
            self.cache_file.write_text(json.dumps(self.cache))
            self.dirty = False


emb = Embedder()


def doc_text(a):
    return (f"search_document: {a['name']}. {a['description']} {a['what_it_does']} "
            f"Data: {a['data_used']}. Techniques: {a['technique']}.")


def query_text(branch, topic, details=""):
    return f"search_query: {topic}. Engineering branch: {branch}. {details}".strip()


def toks(t):
    return {w for w in re.findall(r"[a-z0-9]+", t.lower()) if len(w) > 3 and w not in STOP}


def stem(w):
    return re.sub(r"(ing|ies|es|s|ed|al|ion)$", "", w)


def sentences(a):
    s = re.split(r"(?<=[.;])\s+", a["description"] + " " + a["what_it_does"])
    return [x.strip() for x in s if len(x.strip()) > 20]


# ---------------------------------------------------------------------- store
class Store:
    def __init__(self):
        self.lock = threading.Lock()
        self.apps = json.loads((DATA / "applications.json").read_text(encoding="utf-8"))
        if (DATA / "added.json").exists():
            self.apps += json.loads((DATA / "added.json").read_text(encoding="utf-8"))
            self._migrate_owners()
        self.topics = json.loads((DATA / "topics.json").read_text(encoding="utf-8"))
        self.M = None
        self.sent = []       # (app_index, text)
        self.S = None
        self.graph_cache = None

    def _migrate_owners(self):
        """User-added records that predate ownership become admin-owned."""
        todo = [a for a in self.apps if a.get("user_added") and not a.get("added_by_id")]
        if not todo:
            return
        adm = next((u for u in _auth._load() if u.get("role") == "admin"), None)
        if not adm:
            return
        for a in todo:
            a["added_by_id"] = adm["id"]
            a.setdefault("added_by", adm["name"])
        added = [x for x in self.apps if x.get("user_added")]
        try:
            (DATA / "added.json").write_text(json.dumps(added, indent=1), encoding="utf-8")
        except Exception:
            pass

    def _persist(self):
        added = [x for x in self.apps if x.get("user_added")]
        (DATA / "added.json").write_text(json.dumps(added, indent=1), encoding="utf-8")

    def index_of(self, rid):
        return next((i for i, x in enumerate(self.apps) if x["id"] == rid), None)

    def next_user_id(self):
        n = [int(m.group(1)) for x in self.apps if (m := re.fullmatch(r"U(\d+)", x["id"]))]
        return f"U{(max(n) if n else 0) + 1:02d}"

    async def update(self, rid, fields):
        with self.lock:
            i = self.index_of(rid)
            new = {**self.apps[i], **fields}
        v = await emb.embed([doc_text(new)])
        ss = sentences(new)
        sv = await emb.embed(["search_document: " + s for s in ss]) if ss else np.zeros((0, self.M.shape[1]))
        with self.lock:
            i = self.index_of(rid)
            if i is None:
                return False
            self.apps[i] = new
            self.M = self.M.copy()
            self.M[i] = v[0]
            keep = [j for j, (ai, _) in enumerate(self.sent) if ai != i]
            self.sent = [self.sent[j] for j in keep] + [(i, s) for s in ss]
            S = self.S[keep] if len(keep) else self.S[:0]
            self.S = np.vstack([S, sv]) if len(sv) else S
            self.graph_cache = None
            self._persist()
        emb.save()
        return True

    def remove(self, rid):
        with self.lock:
            i = self.index_of(rid)
            if i is None:
                return False
            del self.apps[i]
            self.M = np.delete(self.M, i, axis=0)
            keep = [j for j, (ai, _) in enumerate(self.sent) if ai != i]
            self.sent = [(ai - 1 if ai > i else ai, s) for ai, s in (self.sent[j] for j in keep)]
            self.S = self.S[keep] if keep else self.S[:0]
            self.graph_cache = None
            self._persist()
        return True

    async def build(self):
        self.M = await emb.embed([doc_text(a) for a in self.apps])
        self.sent = [(i, s) for i, a in enumerate(self.apps) for s in sentences(a)]
        self.S = await emb.embed(["search_document: " + s for _, s in self.sent])
        emb.save()

    async def add(self, a):
        v = await emb.embed([doc_text(a)])
        ss = sentences(a)
        sv = await emb.embed(["search_document: " + s for s in ss]) if ss else np.zeros((0, self.M.shape[1]))
        with self.lock:
            i = len(self.apps)
            self.apps.append(a)
            self.M = np.vstack([self.M, v])
            self.sent += [(i, s) for s in ss]
            self.S = np.vstack([self.S, sv]) if len(sv) else self.S
            self.graph_cache = None
            self._persist()
        emb.save()
        return i


store = Store()


def labels(score):
    t = THRESH[emb.backend]
    return "High" if score >= t["high"] else "Medium" if score >= t["medium"] else "Low"


async def retrieve(branch, topic, details="", level=None, k=5, evidence=True):
    q = (await emb.embed([query_text(branch, topic, details)]))[0]
    with store.lock:
        M, S, apps, sent = store.M, store.S, list(store.apps), list(store.sent)
    sims = M @ q
    ssims = S @ q
    by_app = {}
    for j, (ai, _) in enumerate(sent):
        by_app.setdefault(ai, []).append(j)
    qt = {stem(w) for w in toks(f"{topic} {details}")}
    rows = []
    for i, a in enumerate(apps):
        s = float(sims[i])
        if branch in a["branches"]:
            s += 0.02  # soft boost, never a hard filter
        if level and LEVELS.get(a["difficulty"], 2) > LEVELS[level]:
            s -= 0.01 * (LEVELS[a["difficulty"]] - LEVELS[level])
        ev, hl = "", []
        if evidence:
            idx = by_app.get(i, [])
            if idx:
                ev = sent[max(idx, key=lambda j: ssims[j])][1]
            text_tokens = {stem(w) for w in toks(doc_text(a))}
            hl = sorted(w for w in qt if w in text_tokens)
        rows.append({"idx": i, "score": round(s, 4), "evidence": ev, "highlight": hl})
    rows.sort(key=lambda r: -r["score"])
    return rows[:k]


# ------------------------------------------------------------------------ LLM
async def llm_json(system, user, schema, num_predict=380):
    body = {"model": LLM_MODEL, "stream": False, "format": schema, "keep_alive": "30m",
            "options": {"temperature": 0.2, "num_predict": num_predict, "num_ctx": 1024},
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}]}
    async with httpx.AsyncClient(timeout=180) as c:
        r = await c.post(f"{OLLAMA}/api/chat", json=body)
        r.raise_for_status()
        return json.loads(r.json()["message"]["content"])


def record_block(a):
    c = ("\nKey concepts: " + ", ".join(a["concepts"])) if a.get("concepts") else ""
    return (f"RECORD {a['id']}\nName: {a['name']}\nDescription: {a['description']}\nWhat it does: {a['what_it_does']}\n"
            f"Data used: {a['data_used']}\nTechniques: {a['technique']}\nDifficulty: {a['difficulty']}{c}")


EXPLAIN_SCHEMA = {"type": "object", "properties": {
    "record_id": {"type": "string"},
    "explanation": {"type": "string"},
    "projects": {"type": "array", "items": {"type": "object", "properties": {
        "title": {"type": "string"}, "what_to_build": {"type": "string"}},
        "required": ["title", "what_to_build"]}}},
    "required": ["record_id", "explanation", "projects"]}

EXPLAIN_SHORT = {"type": "object", "properties": {"record_id": {"type": "string"}, "explanation": {"type": "string"}},
                 "required": ["record_id", "explanation"]}
SYSTEM_EXPLAIN = ("You are an engineering mentor. Use ONLY the RECORD given. Never add companies, statistics, product names or "
                  "facts that are not in the RECORD. Write for a student. Output JSON only.")


def user_explain(branch, topic, a, level, weeks):
    return (f"{record_block(a)}\n\nStudent branch: {branch}\nSyllabus topic: {topic}\nStudent level: {level}\n"
            f"Time available: {weeks} week(s)\n\nTasks:\n1. explanation: in 1-2 sentences (max 40 words) say how the syllabus topic "
            f"connects to this record. Use words from the RECORD.\n2. projects: exactly 2 small projects a {level} student can finish "
            f"in {weeks} week(s). Each: title (max 8 words), what_to_build (1 short sentence)."
            "\n"
            f"Set record_id to \"{a['id']}\".")


def template_explanation(branch, topic, a, hl):
    shared = (" Shared ideas: " + ", ".join(hl[:5]) + ".") if hl else ""
    return f"{topic} ({branch}) relates to {a['name']}: {a['what_it_does']}{shared}"


def template_projects(a, weeks, level):
    tech = a["technique"].split(",")[0].strip()
    d = max(1, min(weeks * 7, 5 if a["difficulty"] == "Beginner" else 10))
    return [
        {"title": f"Mini {a['name']} prototype", "what_to_build": f"Build a small {tech} model on a public dataset of: {a['data_used']}.",
         "dataset": a["data_used"], "tools": f"Python, {tech}", "days": d},
        {"title": f"{a['name']}: results dashboard", "what_to_build": "Visualise model predictions and errors and write a one-page evaluation.",
         "dataset": a["data_used"], "tools": "Python, matplotlib", "days": max(1, d // 2)}]


def check_grounding(text, a, branch, topic, extra=""):
    allowed = toks(record_block(a) + " " + topic + " " + branch + " " + extra)
    allowed = {stem(w) for w in allowed}
    words = re.findall(r"\b[A-Z][a-zA-Z0-9\-]{3,}\b|\b\d[\d,.%]*\b", text)
    bad = []
    for w in words:
        lw = w.lower()
        if stem(lw) in allowed or lw in STOP or lw in {b.lower() for b in BRANCHES}:
            continue
        bad.append(w)
    # first word of a sentence is capitalised by grammar; ignore those
    starts = {s.split()[0] for s in re.split(r"(?<=[.!?])\s+", text) if s.split()}
    bad = [b for b in bad if b not in starts or b.isdigit()]
    return bad


def base_result(branch, topic, row, level):
    a = store.apps[row["idx"]]
    return a, {"id": a["id"], "name": a["name"], "branches": a["branches"], "difficulty": a["difficulty"],
               "description": a["description"], "what_it_does": a["what_it_does"], "data_used": a["data_used"],
               "technique": a["technique"], "example_use": a["example_use"], "score": row["score"],
               "confidence": labels(row["score"]), "evidence": row["evidence"], "highlight": row["highlight"],
               "concepts": a.get("concepts", []), "project_seeds": a.get("project_seeds", []),
               "cross_branch": branch not in a["branches"],
               "stretch": LEVELS.get(a["difficulty"], 2) > LEVELS[level], "mode": "template", "checks": {}}


def template_result(branch, topic, row, level, weeks):
    a, result = base_result(branch, topic, row, level)
    result["explanation"] = template_explanation(branch, topic, a, row["highlight"])
    result["projects"] = template_projects(a, weeks, level)
    return result


async def build_result(branch, topic, row, level, weeks, details, full=True):
    a, result = base_result(branch, topic, row, level)
    result["mode"] = "llm"
    prompt = user_explain(branch, topic, a, level, weeks)
    result["checks"]["prompt"] = SYSTEM_EXPLAIN + "\n\n" + prompt
    try:
        if full:
            out = await llm_json(SYSTEM_EXPLAIN, prompt, EXPLAIN_SCHEMA, 160)
        else:
            out = await llm_json(SYSTEM_EXPLAIN, prompt.split("2. projects")[0] + f"Set record_id to \"{a['id']}\".",
                                 EXPLAIN_SHORT, 65)
            out["projects"] = []
        cite_ok = out.get("record_id") == a["id"]
        bad = check_grounding(out.get("explanation", ""), a, branch, topic, details)
        result["checks"].update({"citation_valid": cite_ok, "ungrounded_terms": bad})
        expl = out.get("explanation", "").strip()
        if not cite_ok or len(bad) > 2 or len(expl) < 20:
            result["mode"] = "template (guardrail triggered)"
            expl = template_explanation(branch, topic, a, row["highlight"])
        projs = []
        tp = template_projects(a, weeks, level)
        for n, p in enumerate(out.get("projects", [])[:2]):
            if all(isinstance(p.get(k), str) and p.get(k).strip() for k in ("title", "what_to_build")):
                projs.append({"title": p["title"].strip(), "what_to_build": p["what_to_build"].strip(),
                              "dataset": a["data_used"], "tools": tp[n]["tools"], "days": tp[n]["days"]})
        if len(projs) < 2:
            projs = tp
            result["checks"]["projects"] = "template"
        result["explanation"], result["projects"] = expl, projs
    except Exception as e:
        result["mode"] = "template (LLM unavailable)"
        result["checks"]["error"] = str(e)[:120]
        result["explanation"] = template_explanation(branch, topic, a, row["highlight"])
        result["projects"] = template_projects(a, weeks, level)
    return result


# ------------------------------------------------------------------ unanswered
UNANS = DATA / "unanswered.json"
EVAL_SET = DATA / "eval_set.json"


def read_unans():
    items = json.loads(UNANS.read_text()) if UNANS.exists() else []
    for it in items:
        it.setdefault("resolved", False)
    return items


def log_unanswered(branch, topic, score):
    items = read_unans()
    for it in items:
        if it["branch"] == branch and it["topic"].lower() == topic.lower():
            it["count"] += 1
            it["best_score"] = max(it["best_score"], round(score, 3)) if not it["resolved"] else round(score, 3)
            it["resolved"] = False
            it["ts"] = int(time.time())
            break
    else:
        items.append({"branch": branch, "topic": topic, "count": 1, "best_score": round(score, 3), "ts": int(time.time()),
                      "resolved": False})
    UNANS.write_text(json.dumps(items, indent=1))


async def recheck_gaps():
    items = read_unans()
    n = 0
    th = THRESH[emb.backend]["no_match"]
    for it in items:
        if it["resolved"]:
            continue
        top = (await retrieve(it["branch"], it["topic"], k=1, evidence=False))[0]
        it["best_score"] = round(top["score"], 3)
        if top["score"] >= th:
            it["resolved"] = True
            n += 1
    if items:
        UNANS.write_text(json.dumps(items, indent=1))
    return n


# ------------------------------------------------------------------------ eval
async def compute_eval():
    items = json.loads(EVAL_SET.read_text(encoding="utf-8")) if EVAL_SET.exists() else []
    qs = await emb.embed([query_text(i["branch"], i["topic"]) for i in items]) if items else []
    with store.lock:
        M, apps = store.M, list(store.apps)
    boost = {}
    per = []
    for it, q in zip(items, qs):
        sims = M @ q
        sc = np.array([float(sims[i]) + (0.02 if it["branch"] in a["branches"] else 0) for i, a in enumerate(apps)])
        order = np.argsort(-sc)[:5]
        per.append({"branch": it["branch"], "topic": it["topic"], "kind": it.get("kind", ""), "expected": it.get("expected"),
                    "top_score": round(float(sc[order[0]]), 4), "top_ids": [apps[int(j)]["id"] for j in order]})
    return per


def eval_metrics(per, th):
    pos = [p for p in per if p["expected"]]
    neg = [p for p in per if not p["expected"]]

    def hit(p, k):
        return p["top_score"] >= th and bool(set(p["expected"]) & set(p["top_ids"][:k]))
    h1 = sum(hit(p, 1) for p in pos)
    h3 = sum(hit(p, 3) for p in pos)
    rej = sum(p["top_score"] < th for p in neg)
    m = {"hit1": round(h1 / len(pos), 4) if pos else 0, "hit3": round(h3 / len(pos), 4) if pos else 0,
         "correct_reject": round(rej / len(neg), 4) if neg else 0,
         "false_accept": round(1 - rej / len(neg), 4) if neg else 0, "n_pos": len(pos), "n_neg": len(neg)}
    failed = [p for p in per if (p["expected"] and not hit(p, 3)) or (not p["expected"] and p["top_score"] >= th)]
    return m, failed


# ------------------------------------------------------------------------ API
app = FastAPI(title="Syllabus to Solutions")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
                   allow_methods=["*"], allow_headers=["*"])


async def warm():
    try:
        await llm_json("Reply with JSON.", "Return {\"ok\": true}", {"type": "object", "properties": {"ok": {"type": "boolean"}}}, 8)
    except Exception:
        pass


@app.on_event("startup")
async def startup():
    await emb.detect()
    await store.build()
    asyncio.create_task(warm())


class SearchReq(BaseModel):
    branch: str
    topic: str
    details: str = ""
    level: str = "Intermediate"
    weeks: int = 2
    explain: bool = True


@app.get("/api/meta")
async def meta():
    ok = False
    try:
        async with httpx.AsyncClient(timeout=3) as c:
            ok = (await c.get(f"{OLLAMA}/api/tags")).status_code == 200
    except Exception:
        pass
    return {"branches": BRANCHES, "topics": store.topics, "apps": len(store.apps), "embedding_backend": emb.backend,
            "llm": LLM_MODEL, "ollama_up": ok, "thresholds": THRESH[emb.backend]}


@app.post("/api/search")
async def search(r: SearchReq):
    if r.branch not in BRANCHES or not r.topic.strip():
        raise HTTPException(400, "Provide a valid branch and a topic")
    level = r.level if r.level in LEVELS else "Intermediate"
    weeks = min(max(r.weeks, 1), 8)
    t0 = time.time()
    rows = await retrieve(r.branch, r.topic.strip(), r.details, level, k=5)
    th = THRESH[emb.backend]
    good = [x for x in rows if x["score"] >= th["no_match"]]
    base = {"query": {"branch": r.branch, "topic": r.topic, "level": level, "weeks": weeks},
            "backend": emb.backend, "threshold": th["no_match"], "retrieved": [store.apps[x["idx"]]["id"] for x in rows]}
    if not good:
        log_unanswered(r.branch, r.topic, rows[0]["score"])
        near = [{"id": store.apps[x["idx"]]["id"], "name": store.apps[x["idx"]]["name"], "score": x["score"]} for x in rows[:3]]
        return {**base, "no_match": True, "near_misses": near,
                "message": ("No good match in the current dataset. The closest records are shown only for transparency and "
                            "are not strong links. This topic was logged under 'Unanswered topics' so someone can add a real "
                            "application for it.")}
    top = good[:3]
    if r.explain:
        results = await asyncio.gather(*[build_result(r.branch, r.topic, x, level, weeks, r.details, full=(n == 0))
                                   for n, x in enumerate(top)])
    else:
        results = [template_result(r.branch, r.topic, x, level, weeks) for x in top]
    also = [{"id": store.apps[x["idx"]]["id"], "name": store.apps[x["idx"]]["name"], "score": x["score"]} for x in good[3:]]
    return {**base, "no_match": False, "results": results, "also_related": also, "elapsed_s": round(time.time() - t0, 1)}


class NewApp(BaseModel):
    name: str
    branches: list[str]
    description: str
    what_it_does: str
    data_used: str = ""
    technique: str = ""
    example_use: str = ""
    difficulty: str = "Intermediate"
    force: bool = False


@app.post("/api/applications")
async def add_application(n: NewApp, request: Request, user=Depends(require_permission("applications:create"))):
    if not n.name.strip() or not n.description.strip() or not n.what_it_does.strip():
        raise HTTPException(400, "name, description and what_it_does are required")
    br = [b for b in n.branches if b in BRANCHES]
    if not br:
        raise HTTPException(400, "Choose at least one valid branch")
    a = {"id": store.next_user_id(), "name": n.name.strip(), "branches": br,
         "description": n.description.strip(), "what_it_does": n.what_it_does.strip(), "data_used": n.data_used.strip(),
         "technique": n.technique.strip(), "example_use": n.example_use.strip() or "Illustrative: user-added entry",
         "difficulty": n.difficulty if n.difficulty in LEVELS else "Intermediate", "user_added": True,
         "added_by": user["name"], "added_by_id": user["id"]}
    if not n.force:
        v = (await emb.embed([doc_text(a)]))[0]
        sims = store.M @ v
        j = int(np.argmax(sims))
        dup_th = 0.90 if emb.backend == "ollama" else 0.6
        if sims[j] >= dup_th:
            return {"added": False, "duplicate_of": {"id": store.apps[j]["id"], "name": store.apps[j]["name"], "similarity": round(float(sims[j]), 3)},
                    "message": "A near-identical application already exists. Resubmit with force to add anyway."}
    await store.add(a)
    audit(request, user, "application_create", a["id"], a["name"])
    resolved = await recheck_gaps()
    return {"added": True, "id": a["id"], "total": len(store.apps), "resolved_gaps": resolved}


class DraftReq(BaseModel):
    text: str


DRAFT_SCHEMA = {"type": "object", "properties": {
    "name": {"type": "string"}, "branches": {"type": "array", "items": {"type": "string", "enum": BRANCHES}},
    "description": {"type": "string"}, "what_it_does": {"type": "string"}, "data_used": {"type": "string"},
    "technique": {"type": "string"}, "difficulty": {"type": "string", "enum": list(LEVELS)}},
    "required": ["name", "branches", "description", "what_it_does", "data_used", "technique", "difficulty"]}


@app.post("/api/applications/draft")
async def draft(d: DraftReq, user=Depends(require_permission("drafts:create"))):
    if len(d.text.strip()) < 30:
        raise HTTPException(400, "Paste a few sentences describing the application")
    sys_p = ("Convert the user's text into a structured record. Use ONLY information in the text. If the text does not state "
             "something, write 'not stated'. Output JSON only.")
    usr = (f"TEXT:\n{d.text.strip()}\n\nFields: name; branches (from {BRANCHES}); description (1-2 sentences); what_it_does "
           f"(1 sentence); data_used; technique; difficulty (Beginner, Intermediate or Advanced).")
    try:
        out = await llm_json(sys_p, usr, DRAFT_SCHEMA, 400)
        out["branches"] = [b for b in out.get("branches", []) if b in BRANCHES]
        return {"draft": out, "note": "AI draft. Review and edit before saving."}
    except Exception as e:
        raise HTTPException(503, f"LLM unavailable: {str(e)[:100]}")


class GapReq(BaseModel):
    branch: str
    topic: str


@app.post("/api/gaps/draft")
async def gap_draft(g: GapReq, user=Depends(require_permission("drafts:create"))):
    if g.branch not in BRANCHES or not g.topic.strip():
        raise HTTPException(400, "Provide a valid branch and a topic")
    sys_p = ("You help fill gaps in a catalogue of real-world AI applications for engineering students. Describe ONE widely "
             "known, general application of AI related to the topic. Use only well-known general knowledge. Do not invent "
             "companies, products, statistics or numbers. For any part you are not sure about, write exactly 'not stated'. "
             "Output JSON only.")
    usr = (f"Engineering branch: {g.branch}\nSyllabus topic: {g.topic.strip()}\n\nFields: name; branches (from {BRANCHES}); "
           f"description (1-2 sentences); what_it_does (1 sentence); data_used; technique; difficulty "
           f"(Beginner, Intermediate or Advanced). If no real AI application exists for this topic, set name to 'not stated'.")
    try:
        out = await llm_json(sys_p, usr, DRAFT_SCHEMA, 400)
    except Exception as e:
        raise HTTPException(503, f"LLM unavailable: {str(e)[:100]}")
    out["branches"] = [b for b in out.get("branches", []) if b in BRANCHES]
    if not out["branches"] or len(out["branches"]) > 3:
        out["branches"] = [g.branch]
    for k in ("name", "description", "what_it_does", "data_used", "technique"):
        if not str(out.get(k, "")).strip():
            out[k] = "not stated"
    if out.get("difficulty") not in LEVELS:
        out["difficulty"] = "Intermediate"
    return {"draft": out, "unverified": True,
            "note": "AI-generated from a 1B local model's general knowledge. Unverified: check every field before adding. Never added automatically."}


class SyllabusReq(BaseModel):
    branch: str
    text: str


@app.post("/api/syllabus")
async def syllabus(r: SyllabusReq):
    lines = [re.sub(r"^\s*(?:[-*\u2022]|\d+[.)])\s*", "", l).strip() for l in r.text.splitlines()]
    lines = [l for l in lines if len(l) > 2]
    if len(lines) == 1:
        lines = [x.strip() for x in re.split(r"[;,]", lines[0]) if len(x.strip()) > 2]
    lines = lines[:40]
    if not lines:
        raise HTTPException(400, "No topics found")
    Q = await emb.embed([query_text(r.branch, t) for t in lines])
    with store.lock:
        M, apps = store.M, list(store.apps)
    sims = Q @ M.T
    th = THRESH[emb.backend]
    out = []
    for t, row in zip(lines, sims):
        j = int(np.argmax(row))
        s = float(row[j]) + (0.02 if r.branch in apps[j]["branches"] else 0)
        out.append({"topic": t, "score": round(s, 3), "app_id": apps[j]["id"], "app": apps[j]["name"],
                    "level": "none" if s < th["no_match"] else labels(s)})
    cov = sum(1 for o in out if o["level"] != "none")
    return {"branch": r.branch, "topics": out, "covered": cov, "total": len(out)}


@app.get("/api/graph")
async def graph():
    if store.graph_cache:
        return store.graph_cache
    th = THRESH[emb.backend]
    nodes = [{"id": f"B:{b}", "label": b, "type": "branch"} for b in BRANCHES]
    edges = []
    flat = [(b, t) for b in BRANCHES for t in store.topics.get(b, [])]
    Q = await emb.embed([query_text(b, t) for b, t in flat])
    sims = Q @ store.M.T
    for (b, t), row in zip(flat, sims):
        nid = f"T:{b}:{t}"
        nodes.append({"id": nid, "label": t, "type": "topic", "branch": b})
        edges.append({"from": f"B:{b}", "to": nid, "kind": "has"})
        for j in np.argsort(-row)[:2]:
            if row[j] + 0.02 >= th["no_match"]:
                edges.append({"from": nid, "to": f"A:{store.apps[j]['id']}", "kind": "match", "w": round(float(row[j]), 3)})
    for i, a in enumerate(store.apps):
        nodes.append({"id": f"A:{a['id']}", "label": a["name"], "type": "app", "branches": a["branches"]})
    store.graph_cache = {"nodes": nodes, "edges": edges}
    return store.graph_cache


class CompareReq(BaseModel):
    a_branch: str
    a_topic: str
    b_branch: str
    b_topic: str


@app.post("/api/compare")
async def compare(r: CompareReq):
    qa, qb = await emb.embed([query_text(r.a_branch, r.a_topic), query_text(r.b_branch, r.b_topic)])
    sims = store.M @ np.vstack([qa, qb]).T
    th = THRESH[emb.backend]["no_match"]

    def top(c):
        idx = np.argsort(-sims[:, c])[:5]
        return [int(i) for i in idx if sims[i, c] >= th - 0.02]
    ta, tb = top(0), top(1)
    shared_ids = [store.apps[i]["id"] for i in ta if i in tb]

    def techs(ix):
        return {w for i in ix for w in toks(store.apps[i]["technique"])}
    shared_t = sorted(techs(ta) & techs(tb))

    def pack(ix, c):
        return [{"id": store.apps[i]["id"], "name": store.apps[i]["name"], "score": round(float(sims[i, c]), 3)} for i in ix]
    return {"topic_similarity": round(float(qa @ qb), 3), "a": pack(ta, 0), "b": pack(tb, 1),
            "shared_applications": [{"id": i, "name": next(x["name"] for x in store.apps if x["id"] == i)} for i in shared_ids],
            "shared_techniques": shared_t,
            "only_a": [x for x in pack(ta, 0) if x["id"] not in shared_ids],
            "only_b": [x for x in pack(tb, 1) if x["id"] not in shared_ids]}


class RoadmapReq(BaseModel):
    app_id: str
    project_title: str
    what_to_build: str
    level: str = "Intermediate"
    weeks: int = 2


ROAD_SCHEMA = {"type": "object", "properties": {
    "milestones": {"type": "array", "items": {"type": "object", "properties": {
        "week": {"type": "integer"}, "goal": {"type": "string"}, "tasks": {"type": "array", "items": {"type": "string"}}},
        "required": ["week", "goal", "tasks"]}},
    "tech_stack": {"type": "array", "items": {"type": "string"}},
    "definition_of_done": {"type": "string"}},
    "required": ["milestones", "tech_stack", "definition_of_done"]}


@app.post("/api/roadmap")
async def roadmap(r: RoadmapReq):
    a = next((x for x in store.apps if x["id"] == r.app_id), None)
    if not a:
        raise HTTPException(404, "Unknown application")
    weeks = min(max(r.weeks, 1), 8)
    sys_p = "You are a project mentor. Use ONLY the RECORD for domain details. Keep tasks concrete and short. Output JSON only."
    usr = (f"{record_block(a)}\n\nProject: {r.project_title}\nGoal: {r.what_to_build}\nLevel: {r.level}\n"
           f"Create exactly {weeks} weekly milestones (week 1..{weeks}), each with a goal and 3 tasks. tech_stack: tools or "
           f"techniques from the record plus Python. definition_of_done: one sentence.")
    try:
        out = await llm_json(sys_p, usr, ROAD_SCHEMA, 600)
        out["milestones"] = out["milestones"][:weeks]
        out["source"] = "llm"
        return out
    except Exception:
        tech = [t.strip() for t in a["technique"].split(",")] + ["Python"]
        steps = [("Understand the data and problem", ["Find a public dataset similar to: " + a["data_used"], "Explore and plot the data", "Write the problem statement"]),
                 ("Build a baseline model", [f"Train a simple baseline ({tech[0]})", "Split train/test data", "Record the baseline metric"]),
                 ("Improve and evaluate", ["Tune the model", "Compare against the baseline", "Analyse the errors"]),
                 ("Package and present", ["Build a small demo or dashboard", "Write a short report", "Prepare a 5-minute presentation"])]
        ms = [{"week": i + 1, "goal": steps[min(i, 3)][0], "tasks": steps[min(i, 3)][1]} for i in range(weeks)]
        return {"milestones": ms, "tech_stack": tech, "source": "template",
                "definition_of_done": "A working model with a reported metric, a demo and a short write-up."}


@app.get("/api/unanswered")
async def unanswered():
    return read_unans()


@app.delete("/api/unanswered")
async def clear_unanswered(request: Request, user=Depends(require_permission("gaps:clear"))):
    if UNANS.exists():
        UNANS.unlink()
    audit(request, user, "gaps_clear", "unanswered")
    return {"ok": True}


@app.get("/api/applications")
async def list_apps():
    return [{k: a[k] for k in ("id", "name", "branches", "difficulty", "description", "what_it_does")}
            | ({"user_added": a.get("user_added", False)} | ({k: a.get(k, "") for k in ("data_used", "technique", "example_use", "added_by", "added_by_id")} if a.get("user_added") else {}))
            for a in store.apps]


class EditApp(BaseModel):
    name: str | None = None
    branches: list[str] | None = None
    description: str | None = None
    what_it_does: str | None = None
    data_used: str | None = None
    technique: str | None = None
    example_use: str | None = None
    difficulty: str | None = None


def _authorize_record(request, user, rid, kind):
    """kind: 'update' | 'delete'. Returns the record or raises 401/403/404."""
    if not user:
        raise HTTPException(401, "Please sign in to do this")
    rec = next((x for x in store.apps if x["id"] == rid), None)
    if not rec:
        raise HTTPException(404, "Application not found")
    verb = "edit" if kind == "update" else "delete"
    deny = None
    if not rec.get("user_added"):
        deny = "Built-in records are read-only"
    elif has_perm(user, f"applications:{kind}_any"):
        pass
    elif not has_perm(user, f"applications:{kind}_own"):
        deny = f"You do not have permission to {verb} applications"
    elif rec.get("added_by_id") != user["id"]:
        deny = f"You do not have permission to {verb} records added by someone else"
    if deny:
        audit(request, user, "permission_denied", f"{request.method} {request.url.path}", deny)
        raise HTTPException(403, deny)
    return rec


@app.put("/api/applications/{rid}")
async def update_application(rid: str, n: EditApp, request: Request, user=Depends(get_optional_user)):
    rec = _authorize_record(request, user, rid, "update")
    f = {}
    for k in ("name", "description", "what_it_does", "data_used", "technique", "example_use"):
        v = getattr(n, k)
        if v is not None:
            f[k] = v.strip()
    for k in ("name", "description", "what_it_does"):
        if k in f and not f[k]:
            raise HTTPException(400, f"{k} cannot be empty")
    if n.branches is not None:
        br = [b for b in n.branches if b in BRANCHES]
        if not br:
            raise HTTPException(400, "Choose at least one valid branch")
        f["branches"] = br
    if n.difficulty is not None:
        if n.difficulty not in LEVELS:
            raise HTTPException(400, "difficulty must be Beginner, Intermediate or Advanced")
        f["difficulty"] = n.difficulty
    if not await store.update(rid, f):
        raise HTTPException(404, "Application not found")
    audit(request, user, "application_update", rid, ",".join(sorted(f)))
    resolved = await recheck_gaps()
    return {"ok": True, "id": rid, "resolved_gaps": resolved}


@app.delete("/api/applications/{rid}")
async def delete_application(rid: str, request: Request, user=Depends(get_optional_user)):
    rec = _authorize_record(request, user, rid, "delete")
    if not store.remove(rid):
        raise HTTPException(404, "Application not found")
    audit(request, user, "application_delete", rid, rec["name"])
    return {"ok": True, "total": len(store.apps)}


@app.get("/api/eval")
async def eval_endpoint():
    per = await compute_eval()
    th = THRESH[emb.backend]
    m, failed = eval_metrics(per, th["no_match"])
    return {"threshold": th["no_match"], "thresholds": th, "metrics": m, "per_query": per, "failed": failed}


class ThreshReq(BaseModel):
    no_match: float


@app.post("/api/threshold")
async def set_threshold(t: ThreshReq, request: Request, user=Depends(require_permission("threshold:set"))):
    if not (0.0 <= t.no_match <= 1.0):
        raise HTTPException(400, "no_match must be between 0 and 1")
    th = THRESH[emb.backend]
    th["no_match"] = round(t.no_match, 4)
    th["medium"] = max(th["medium"], th["no_match"] + 0.01)
    th["high"] = max(th["high"], th["medium"] + 0.01)
    if emb.backend == "ollama":
        CONFIG.write_text(json.dumps(th, indent=1))
    audit(request, user, "threshold_change", emb.backend, f"no_match={th['no_match']}")
    return {"ok": True, "thresholds": th}


# ------------------------------------------------- pluggable routers (auth, chat)
import importlib
for _name in ("auth", "chat"):
    try:
        app.include_router(importlib.import_module(f"backend.{_name}").router)
    except ModuleNotFoundError as _e:
        if _e.name != f"backend.{_name}":
            raise


# ----------------------------------------------------------- frontend (built)if (DIST / "assets").exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")


@app.get("/{path:path}")
async def spa(path: str):
    if path.startswith("api/"):
        raise HTTPException(404, "Not found")
    if DIST.exists():
        f = (DIST / path).resolve()
        if path and DIST.resolve() in f.parents and f.is_file():
            return FileResponse(f)
        if (DIST / "index.html").exists():
            return FileResponse(DIST / "index.html")
    raise HTTPException(404, "Frontend not built. Run `npm run build` in frontend/ or use the Vite dev server.")

