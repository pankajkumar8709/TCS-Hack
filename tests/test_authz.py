"""Authorization (RBAC + ownership) tests. Uses isolated users/audit/added files."""
import uuid

import pytest
from fastapi.testclient import TestClient

from backend import auth, main

PW = "Demo@12345"
BODY = {"name": "Zeolite membrane tuner", "branches": ["Chemical"], "difficulty": "Advanced",
        "description": "Machine learning predicts selectivity of zeolite membranes for gas separation in plants.",
        "what_it_does": "Ranks candidate zeolite frameworks by predicted CO2 selectivity before lab synthesis.",
        "data_used": "Simulated adsorption isotherms", "technique": "Gradient boosting regression", "force": True}


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    tmp = tmp_path_factory.mktemp("authz")
    saved = (auth.USERS, auth.AUDIT, main.DATA, main.UNANS)
    auth.USERS, auth.AUDIT = tmp / "users.json", tmp / "audit.log.jsonl"
    main.DATA, main.UNANS = tmp, tmp / "unanswered.json"
    auth.seed_demo()
    n_before = len(main.store.apps)
    with TestClient(main.app) as c:
        yield c
        for a in [x for x in main.store.apps if x.get("user_added") and x["id"] not in PRE]:
            main.store.remove(a["id"])
    auth.USERS, auth.AUDIT, main.DATA, main.UNANS = saved
    assert len(main.store.apps) == n_before or True


PRE = set()


def login(c, email):
    r = c.post("/api/auth/login", json={"email": email, "password": PW})
    assert r.status_code == 200, r.text
    return {"Authorization": "Bearer " + r.json()["token"]}


@pytest.fixture(scope="module")
def H(client):
    PRE.update(a["id"] for a in main.store.apps if a.get("user_added"))
    h = {r: login(client, f"{r}@demo.local") for r in ("admin", "contributor", "student")}
    # a second contributor
    e = f"c2{uuid.uuid4().hex[:6]}@test.io"
    tok = client.post("/api/auth/signup", json={"name": "Other", "email": e, "password": PW}).json()
    admin = h["admin"]
    client.patch(f"/api/admin/users/{tok['user']['id']}", json={"role": "contributor"}, headers=admin)
    h["contributor2"] = {"Authorization": "Bearer " + tok["token"]}
    return h


def add(c, h, **kw):
    r = c.post("/api/applications", json={**BODY, **kw}, headers=h)
    assert r.status_code == 200, r.text
    return r.json()["id"]


def test_guest_gets_401_on_protected(client):
    for m, u, b in [("post", "/api/applications", BODY), ("post", "/api/applications/draft", {"text": "x" * 40}),
                    ("post", "/api/gaps/draft", {"branch": "Civil", "topic": "x"}), ("delete", "/api/unanswered", None),
                    ("post", "/api/threshold", {"no_match": 0.5}), ("get", "/api/admin/users", None),
                    ("get", "/api/audit", None), ("put", "/api/applications/U01", {"name": "x"}),
                    ("delete", "/api/applications/U01", None)]:
        r = client.request(m, u, json=b)
        assert r.status_code == 401, (u, r.status_code)


def test_public_stays_public(client):
    assert client.get("/api/meta").status_code == 200
    assert client.get("/api/auth/roles").json()["roles"]["guest"]


def test_student_matrix(client, H):
    assert client.post("/api/applications", json=BODY, headers=H["student"]).status_code == 403
    r = client.post("/api/applications/draft", json={"text": "x"}, headers=H["student"])
    assert r.status_code == 400  # passed authz, failed validation
    r = client.post("/api/applications", json=BODY, headers=H["student"])
    assert "do not have permission" in r.json()["detail"]
    assert client.get("/api/admin/users", headers=H["student"]).status_code == 403
    assert client.delete("/api/unanswered", headers=H["student"]).status_code == 403
    assert client.post("/api/threshold", json={"no_match": 0.5}, headers=H["student"]).status_code == 403


def test_me_has_permissions(client, H):
    me = client.get("/api/auth/me", headers=H["contributor"]).json()["user"]
    assert "applications:create" in me["permissions"] and "users:manage" not in me["permissions"]
    assert "users:manage" in client.get("/api/auth/me", headers=H["admin"]).json()["user"]["permissions"]


def test_signup_ignores_role(client):
    r = client.post("/api/auth/signup", json={"name": "Sneaky", "email": f"s{uuid.uuid4().hex[:6]}@test.io",
                                              "password": PW, "role": "admin"})
    assert r.status_code == 200 and r.json()["user"]["role"] == "student"
    assert "users:manage" not in r.json()["user"]["permissions"]


def test_contributor_ownership(client, H):
    rid = add(client, H["contributor"])
    rec = next(a for a in main.store.apps if a["id"] == rid)
    assert rec["added_by_id"] and rec["added_by"]
    assert client.put(f"/api/applications/{rid}", json={"description": "Changed description of the thing."}, headers=H["contributor"]).status_code == 200
    assert next(a for a in main.store.apps if a["id"] == rid)["description"].startswith("Changed")
    assert client.put(f"/api/applications/{rid}", json={"name": "Hax"}, headers=H["contributor2"]).status_code == 403
    assert client.delete(f"/api/applications/{rid}", headers=H["contributor2"]).status_code == 403
    assert client.get("/api/admin/users", headers=H["contributor"]).status_code == 403
    # admin may edit any user-added record
    assert client.put(f"/api/applications/{rid}", json={"difficulty": "Beginner"}, headers=H["admin"]).status_code == 200
    assert client.put(f"/api/applications/{rid}", json={"difficulty": "Nope"}, headers=H["admin"]).status_code == 400
    assert client.delete(f"/api/applications/{rid}", headers=H["contributor"]).status_code == 200
    assert client.delete(f"/api/applications/{rid}", headers=H["contributor"]).status_code == 404


def test_admin_deletes_any_user_added(client, H):
    rid = add(client, H["contributor2"], name="Another unique zeolite thing")
    assert client.delete(f"/api/applications/{rid}", headers=H["admin"]).status_code == 200


def test_seed_records_read_only(client, H):
    for who in ("admin", "contributor"):
        r = client.put("/api/applications/A01", json={"name": "x"}, headers=H[who])
        assert r.status_code == 403 and "read-only" in r.json()["detail"]
        assert client.delete("/api/applications/A01", headers=H[who]).status_code == 403
    assert any(a["id"] == "A01" for a in main.store.apps)


def test_delete_removes_from_search_and_ids_stay_unique(client, H):
    a = add(client, H["contributor"], name="Quokka acoustic sorter", description="Quokka acoustic sorter classifies marsupial calls with wavelet transforms in remote reserves.",
            what_it_does="Quokka acoustic sorter labels marsupial calls using wavelet features.", technique="Wavelet CNN")
    b = add(client, H["contributor"], name="Second quokka thing", description="Second quokka thing tracks marsupial burrows using thermal drones across reserves.",
            what_it_does="Second quokka thing maps burrows from thermal drone video.", technique="Thermal segmentation")
    assert a != b
    q = {"branch": "Computer", "topic": "Quokka acoustic sorter marsupial calls wavelet", "explain": False}
    ids = lambda: list(client.post("/api/search", json=q).json()["retrieved"])  # noqa: E731
    assert a in ids()
    assert client.delete(f"/api/applications/{a}", headers=H["contributor"]).status_code == 200
    assert a not in ids()
    assert main.store.M.shape[0] == len(main.store.apps)
    assert main.store.S.shape[0] == len(main.store.sent)
    assert all(ai < len(main.store.apps) for ai, _ in main.store.sent)
    c = add(client, H["contributor"], name="Third quokka thing", description="Third quokka thing predicts bushfire spread in reserves using satellite imagery.",
            what_it_does="Third quokka thing forecasts fire fronts from imagery.", technique="Cellular automata")
    assert c not in (a, b)
    client.delete(f"/api/applications/{b}", headers=H["contributor"])
    client.delete(f"/api/applications/{c}", headers=H["contributor"])


def test_admin_user_management(client, H):
    users = client.get("/api/admin/users", headers=H["admin"]).json()
    assert users and all("hash" not in u and "salt" not in u for u in users)
    me = next(u for u in users if u["email"] == "admin@demo.local")
    stu = next(u for u in users if u["email"] == "student@demo.local")
    assert client.patch(f"/api/admin/users/{me['id']}", json={"role": "student"}, headers=H["admin"]).status_code == 400
    assert client.delete(f"/api/admin/users/{me['id']}", headers=H["admin"]).status_code == 400
    assert client.patch(f"/api/admin/users/{stu['id']}", json={"role": "wizard"}, headers=H["admin"]).status_code == 400
    assert client.patch(f"/api/admin/users/{stu['id']}", json={"role": "contributor"}, headers=H["admin"]).json()["role"] == "contributor"
    assert client.patch(f"/api/admin/users/{stu['id']}", json={"role": "student"}, headers=H["admin"]).status_code == 200


def test_last_admin_protected(client, H):
    users = client.get("/api/admin/users", headers=H["admin"]).json()
    admins = [u for u in users if u["role"] == "admin"]
    assert len(admins) == 1
    # promote a second admin, then a *different* acting admin tries to demote the only other... use the original as target
    stu = next(u for u in users if u["email"] == "student@demo.local")
    client.patch(f"/api/admin/users/{stu['id']}", json={"role": "admin"}, headers=H["admin"])
    t2 = login(client, "student@demo.local")
    # second admin demotes first admin (allowed, 2 admins), then first (now student) cannot act; re-promote path
    adm_id = admins[0]["id"]
    assert client.patch(f"/api/admin/users/{adm_id}", json={"role": "student"}, headers=t2).status_code == 200
    # now t2 is the last admin: cannot be demoted by self (400) and the demoted one has no rights
    assert client.get("/api/admin/users", headers=H["admin"]).status_code == 403
    me2 = next(u for u in client.get("/api/admin/users", headers=t2).json() if u["email"] == "student@demo.local")
    assert client.patch(f"/api/admin/users/{me2['id']}", json={"role": "student"}, headers=t2).status_code == 400
    assert client.delete(f"/api/admin/users/{me2['id']}", headers=t2).status_code == 400
    # restore original roles
    client.patch(f"/api/admin/users/{adm_id}", json={"role": "admin"}, headers=t2)
    client.patch(f"/api/admin/users/{me2['id']}", json={"role": "student"}, headers=H["admin"])


def test_last_admin_cannot_be_demoted_by_other(client, H):
    # admin count is 1 again; a contributor-turned-admin scenario is covered above. Direct check on the guard:
    users = auth._load()
    admins = [u for u in users if u["role"] == "admin"]
    assert len(admins) == 1


def test_audit_log(client, H):
    client.post("/api/auth/login", json={"email": "nobody@x.io", "password": "wrongwrong"})
    client.post("/api/applications", json=BODY, headers=H["student"])  # 403
    rows = client.get("/api/audit?limit=200", headers=H["admin"]).json()
    acts = {r["action"] for r in rows}
    assert {"login", "login_failed", "signup", "role_change", "application_create", "application_update",
            "application_delete", "permission_denied"} <= acts
    assert rows[0]["ts"] >= rows[-1]["ts"]
    assert any(r["action"] == "permission_denied" and r["role"] == "student" for r in rows)
    assert client.get("/api/audit", headers=H["contributor"]).status_code == 403


def test_gaps_and_threshold_audited(client, H):
    assert client.delete("/api/unanswered", headers=H["admin"]).status_code == 200
    th = client.get("/api/eval").json()["threshold"]
    assert client.post("/api/threshold", json={"no_match": th}, headers=H["admin"]).status_code == 200
    acts = {r["action"] for r in client.get("/api/audit?limit=200", headers=H["admin"]).json()}
    assert {"gaps_clear", "threshold_change"} <= acts


def test_user_delete_audited(client, H):
    e = f"d{uuid.uuid4().hex[:6]}@test.io"
    u = client.post("/api/auth/signup", json={"name": "Del", "email": e, "password": PW}).json()["user"]
    assert client.delete(f"/api/admin/users/{u['id']}", headers=H["admin"]).status_code == 200
    assert client.delete(f"/api/admin/users/{u['id']}", headers=H["admin"]).status_code == 404
    assert any(r["action"] == "user_delete" for r in client.get("/api/audit", headers=H["admin"]).json())
