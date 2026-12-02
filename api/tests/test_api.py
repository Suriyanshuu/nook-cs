import pytest
from conftest import BASE, email, event_count, reset_token


def signup(client, addr, **extra):
    return client.post("/api/auth/signup", json={"email": addr, "password": "long enough pw", "isAdult": True, **extra})


def test_signup_requires_18_plus_and_long_password(client):
    x = email()
    assert client.post("/api/auth/signup", json={"email": x, "password": "long enough pw", "isAdult": False}).json()["detail"] == "adult"
    assert client.post("/api/auth/signup", json={"email": x, "password": "short", "isAdult": True}).json()["detail"] == "password"


def test_signup_login_logout_and_duplicate(client):
    b = email("b")
    assert signup(client, b).json() == {"email": b}
    assert client.get("/api/me").json() == {"email": b}
    assert signup(client, b.upper()).status_code == 409
    client.post("/api/auth/logout")
    assert client.get("/api/me").status_code == 401
    assert client.post("/api/auth/login", json={"email": b, "password": "wrong password"}).json()["detail"] == "login"
    assert client.post("/api/auth/login", json={"email": b, "password": "long enough pw"}).status_code == 200


def test_progress_sync_merges_newer_copy_and_settings_keep_only_known_keys(client):
    c = email("c")
    signup(client, c)
    lp = lambda at, part: {"part": part, "answers": {}, "completed": False, "skipped": False, "updatedAt": at}
    client.put("/api/me/progress", json={"lessons": {"wcd-01": lp(5, 3)}, "days": ["2026-10-01"]})
    client.put("/api/me/progress", json={"lessons": {"wcd-01": lp(2, 1), "wcd-02": lp(9, 2)}, "days": ["2026-10-02"]})
    client.put("/api/me/settings", json={"theme": "soft", "diagnosis": "should not be stored"})
    data = client.get("/api/me/data").json()
    assert data["progress"]["lessons"]["wcd-01"]["part"] == 3
    assert data["progress"]["lessons"]["wcd-02"]["part"] == 2
    assert data["progress"]["days"] == ["2026-10-01", "2026-10-02"]
    assert data["settings"] == {"theme": "soft"}


def test_delete_account_removes_everything(client):
    d = email("d")
    signup(client, d)
    assert client.delete("/api/me").status_code == 204
    assert client.get("/api/me").status_code == 401
    assert client.post("/api/auth/login", json={"email": d, "password": "long enough pw"}).status_code == 401


def test_password_reset_flow(client, caplog):
    e = email("e")
    signup(client, e)
    client.post("/api/auth/logout")
    with caplog.at_level("WARNING"):
        assert client.post("/api/auth/forgot", json={"email": e}).status_code == 204
    token = reset_token(caplog)
    assert client.post("/api/auth/reset", json={"token": "wrong", "password": "a new password"}).json()["detail"] == "token"
    assert client.post("/api/auth/reset", json={"token": token, "password": "a new password"}).json() == {"email": e}
    assert client.post("/api/auth/reset", json={"token": token, "password": "another one!"}).status_code == 400
    client.post("/api/auth/logout")
    assert client.post("/api/auth/login", json={"email": e, "password": "a new password"}).status_code == 200


def test_writes_from_other_sites_are_refused(client):
    r = client.post("/api/events", json={"lessonId": "wcd-01", "part": 1, "kind": "view"}, headers={"Origin": "https://evil.example"})
    assert r.status_code == 403


def test_rate_limit(client):
    f = email("f")
    for _ in range(10):
        client.post("/api/auth/login", json={"email": f, "password": "x"})
    assert client.post("/api/auth/login", json={"email": f, "password": "x"}).json()["detail"] == "tooMany"


def test_anonymous_endpoints(client):
    assert client.post("/api/events", json={"lessonId": "wcd-01", "part": 1, "kind": "view"}).status_code == 204
    assert client.post("/api/events", json={"lessonId": "wcd-01", "part": 1, "kind": "streak"}).status_code == 422
    assert client.post("/api/reports", json={"lessonId": "wcd-01", "part": 3, "text": "Option B is unclear."}).status_code == 204
    assert client.post("/api/contact", json={"message": "Hello"}).status_code == 204
    assert client.post("/api/survey", json={"moduleId": "binary-numbers", "clear": 3, "nextStep": 0}).status_code == 204


def test_event_counts_add_up(client):
    before = event_count("bin-02")
    for _ in range(3):
        client.post("/api/events", json={"lessonId": "bin-02", "part": 4, "kind": "hint"})
    assert event_count("bin-02") - before == 3


def test_settings_usage_counts_only_for_signed_in_adults(client):
    assert client.post("/api/settings-usage", json={"key": "theme", "value": "soft"}).status_code == 401
    g = email("g")
    signup(client, g)
    assert client.post("/api/settings-usage", json={"key": "theme", "value": "soft"}).status_code == 204
    assert client.post("/api/settings-usage", json={"key": "diagnosis", "value": "x"}).status_code == 400


@pytest.mark.skipif(bool(BASE), reason="in-process unit test of Python merge_progress; the TS merge.ts is covered by vitest")
def test_merge_matches_web_rule():
    from app.main import merge_progress

    a = {"lessons": {"x": {"updatedAt": 5, "part": 3}}, "days": ["d1"], "last": {"lessonId": "x", "at": 5}}
    b = {"lessons": {"x": {"updatedAt": 2, "part": 1}, "y": {"updatedAt": 1, "part": 1}}, "days": ["d0"], "last": {"lessonId": "y", "at": 1}}
    m = merge_progress(a, b)
    assert m["lessons"]["x"]["part"] == 3 and "y" in m["lessons"] and m["days"] == ["d0", "d1"] and m["last"]["lessonId"] == "x"
