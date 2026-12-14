import pytest
from fastapi.testclient import TestClient

from backend import main


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    tmp = tmp_path_factory.mktemp("d")
    main.UNANS = tmp / "unanswered.json"
    real_data = main.DATA
    with TestClient(main.app) as c:
        tok = c.post("/api/auth/login", json={"email": "admin@demo.local", "password": "Demo@12345"}).json()["token"]
        c.headers["Authorization"] = f"Bearer {tok}"
        main.DATA = tmp  # so live-added apps do not touch data/added.json
        yield c
        main.DATA = real_data


def post(c, url, body):
    r = c.post(url, json=body)
    assert r.status_code == 200, r.text
    return r.json()


def test_meta(client):
    m = client.get("/api/meta").json()
    assert m["apps"] >= 32 and "Mechanical" in m["branches"] and m["thresholds"]["no_match"] > 0


def test_search_positive(client):
    j = post(client, "/api/search", {"branch": "Mechanical", "topic": "Vibration analysis", "explain": False})
    assert not j["no_match"]
    assert j["results"][0]["id"] == "A01"
    assert j["results"][0]["concepts"] and j["results"][0]["project_seeds"]


def test_cross_branch(client):
    j = post(client, "/api/search", {"branch": "Civil", "topic": "how electric grids detect short circuits", "explain": False})
    assert not j["no_match"] and "A15" in [r["id"] for r in j["results"]]


def test_no_match_logs_gap(client):
    j = post(client, "/api/search", {"branch": "Computer", "topic": "write me a poem", "explain": False})
    assert j["no_match"] is True
    g = client.get("/api/unanswered").json()
    assert g and set(g[0]) >= {"branch", "topic", "count", "best_score", "ts", "resolved"}


def test_live_add_resolves_gap(client):
    topic = "Chain and compass surveying"
    assert post(client, "/api/search", {"branch": "Civil", "topic": topic, "explain": False})["no_match"]
    r = post(client, "/api/applications", {
        "name": "Land Survey Automation with Drone Photogrammetry and ML", "branches": ["Civil"],
        "description": "Chain and compass surveying style field measurements are replaced by drone images and ML that map land parcels.",
        "what_it_does": "Detects boundaries and generates terrain maps from aerial images to speed up land surveying.",
        "data_used": "Aerial images, GPS points", "technique": "CNN segmentation, photogrammetry", "force": True})
    assert r["added"] and r["resolved_gaps"] >= 1
    j = post(client, "/api/search", {"branch": "Civil", "topic": topic, "explain": False})
    assert not j["no_match"] and j["results"][0]["id"] == r["id"]


def test_applications_fields(client):
    a = client.get("/api/applications").json()[0]
    assert "description" in a and "what_it_does" in a


def test_syllabus_graph_compare(client):
    s = post(client, "/api/syllabus", {"branch": "Mechanical", "text": "Vibration analysis\nHeat Transfer"})
    assert s["total"] == 2
    g = client.get("/api/graph").json()
    assert g["nodes"] and g["edges"]
    c = post(client, "/api/compare", {"a_branch": "Mechanical", "a_topic": "Vibration analysis",
                                      "b_branch": "Civil", "b_topic": "Structural Analysis"})
    assert "topic_similarity" in c


def test_roadmap(client):
    r = post(client, "/api/roadmap", {"app_id": "A01", "project_title": "Gearbox monitor", "what_to_build": "Detect bearing faults", "weeks": 2})
    assert r["milestones"]


def test_threshold_roundtrip(client, tmp_path, monkeypatch):
    monkeypatch.setattr(main, "CONFIG", tmp_path / "config.json")
    old = dict(main.THRESH[main.emb.backend])
    try:
        r = post(client, "/api/threshold", {"no_match": 0.5})
        assert r["ok"] and r["thresholds"]["no_match"] == 0.5
    finally:
        main.THRESH[main.emb.backend].update(old)
