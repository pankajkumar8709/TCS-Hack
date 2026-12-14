import uuid

import pytest
from fastapi.testclient import TestClient

from backend import main


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    main.UNANS = tmp_path_factory.mktemp("d") / "unanswered.json"
    with TestClient(main.app) as c:
        yield c


def uniq():
    return f"t{uuid.uuid4().hex[:8]}@test.io"


def signup(c, email=None, pw="Passw0rd!x"):
    return c.post("/api/auth/signup", json={"name": "Test User", "email": email or uniq(), "password": pw})


def hdr(tok):
    return {"Authorization": f"Bearer {tok}"}


def test_signup_me_logout(client):
    e = uniq()
    r = signup(client, e.upper())
    assert r.status_code == 200
    j = r.json()
    assert j["user"]["email"] == e and j["user"]["role"] in ("student", "admin") and "token" in j
    assert client.get("/api/auth/me", headers=hdr(j["token"])).json()["user"]["email"] == e
    assert client.post("/api/auth/logout").json() == {"ok": True}


def test_signup_validation_and_duplicate(client):
    e = uniq()
    assert signup(client, e).status_code == 200
    assert signup(client, e).status_code == 409
    assert signup(client, "nope").status_code == 400
    assert signup(client, uniq(), "short").status_code == 400
    assert client.post("/api/auth/signup", json={"name": " ", "email": uniq(), "password": "longenough1"}).status_code == 400


def test_login_ok_and_fail(client):
    e = uniq()
    signup(client, e)
    assert client.post("/api/auth/login", json={"email": e, "password": "Passw0rd!x"}).status_code == 200
    r = client.post("/api/auth/login", json={"email": e, "password": "wrong"})
    assert r.status_code == 401 and r.json()["detail"] == "Invalid email or password"
    r = client.post("/api/auth/login", json={"email": uniq(), "password": "wrong"})
    assert r.status_code == 401 and r.json()["detail"] == "Invalid email or password"


def test_rate_limit(client):
    e = uniq()
    codes = [client.post("/api/auth/login", json={"email": e, "password": "bad"}).status_code for _ in range(7)]
    assert codes[:5] == [401] * 5 and codes[5] == 429


def test_me_requires_valid_token(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers=hdr("abc.def")).status_code == 401
    tok = signup(client).json()["token"]
    assert client.get("/api/auth/me", headers=hdr(tok[:-2] + "xx")).status_code == 401


def test_protected_without_token(client):
    assert client.post("/api/applications", json={}).status_code == 401
    assert client.post("/api/applications/draft", json={"text": "x"}).status_code == 401
    assert client.post("/api/gaps/draft", json={"branch": "Civil", "topic": "x"}).status_code == 401
    assert client.delete("/api/unanswered").status_code == 401
    assert client.post("/api/threshold", json={"no_match": 0.5}).status_code == 401


def test_student_vs_admin(client):
    s = client.post("/api/auth/login", json={"email": "admin@demo.local", "password": "Demo@12345"}).json()
    student = signup(client).json()
    assert student["user"]["role"] == "student"
    h = hdr(student["token"])
    assert client.post("/api/threshold", json={"no_match": 0.5}, headers=h).status_code == 403
    assert client.delete("/api/unanswered", headers=h).status_code == 403
    assert client.post("/api/applications", json={"name": "", "description": "", "what_it_does": "", "branches": []}, headers=h).status_code == 403  # students lack applications:create
    assert s["user"]["role"] == "admin"
    assert client.get("/api/meta").status_code == 200  # public
