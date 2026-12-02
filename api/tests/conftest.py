import json
import os
import subprocess
import time
import uuid
from pathlib import Path

import pytest

BASE = os.environ.get("API_BASE_URL")  # set => HTTP contract mode against a live server
WEB = Path(__file__).resolve().parents[2] / "web"

if not BASE:
    os.environ["DATABASE_URL"] = "sqlite://"


@pytest.fixture
def client():
    # Both servers serve /api/... (FastAPI mounts APIRouter(prefix="/api")), so paths need no rewriting.
    if BASE:
        import httpx

        with httpx.Client(base_url=BASE, headers={"Origin": BASE}) as c:
            yield c
    else:
        from fastapi.testclient import TestClient

        yield TestClient(__import__("app.main", fromlist=["app"]).app)


def email(tag="u"):
    return f"{tag}-{uuid.uuid4().hex[:10]}@example.com"


def d1(sql):
    out = subprocess.run(["npx", "wrangler", "d1", "execute", "calm-cs", "--local", "--json", "--command", sql],
                         cwd=WEB, capture_output=True, text=True, check=True).stdout
    return json.loads(out)[0]["results"]


def event_count(lesson_id):
    if BASE:
        return sum(r["count"] for r in d1(f"SELECT count FROM eventcount WHERE lesson_id = '{lesson_id}'"))
    from sqlmodel import Session, select

    from app.main import EventCount, engine

    with Session(engine) as s:
        return sum(r.count for r in s.exec(select(EventCount).where(EventCount.lesson_id == lesson_id)))


def reset_token(caplog):
    if not BASE:
        return caplog.text.split("token=")[1].split()[0]
    for _ in range(20):  # server log is written asynchronously
        text = Path(os.environ["API_LOG_FILE"]).read_text()
        if "token=" in text:
            return text.rsplit("token=", 1)[1].split()[0]
        time.sleep(0.25)
    raise AssertionError("no reset link in API_LOG_FILE")
