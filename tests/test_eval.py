import pytest
from fastapi.testclient import TestClient

from backend import main


@pytest.fixture(scope="module")
def client():
    with TestClient(main.app) as c:
        yield c


def test_eval_quality(client):
    e = client.get("/api/eval").json()
    m = e["metrics"]
    assert m["n_pos"] >= 30 and m["n_neg"] >= 10 and len(e["per_query"]) == m["n_pos"] + m["n_neg"]
    assert m["hit3"] >= 0.8, m
    assert m["correct_reject"] >= 0.8, m
