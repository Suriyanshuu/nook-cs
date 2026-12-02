"""Calm CS API: optional accounts (18+ only), progress/settings sync, reports, contact, anonymous metrics, survey.

Data minimisation (README §13): we store an email, a password hash, the 18+ declaration, UI settings and lesson
progress. No diagnosis, no age, no demographics. Metrics and survey answers carry no user or session id.
"""

import hashlib
import json
import logging
import os
import re
import secrets
import smtplib
import time
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from email.message import EmailMessage
from typing import Any, Literal

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field as PField
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.pool import StaticPool
from sqlmodel import Field, Session, SQLModel, create_engine, delete, select

log = logging.getLogger("calmcs")

DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite:///./calmcs.db")
ALLOWED_ORIGINS = set(os.environ.get("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(","))
APP_URL = os.environ.get("APP_URL", "http://localhost:5173")
COOKIE_SECURE = os.environ.get("COOKIE_SECURE", "0") == "1"
COOKIE = "calmcs_session"
# Sessions never time out for the learner (README §2): the cookie is renewed on every request for another year.
SESSION_LIFETIME = timedelta(days=365)
RESET_LIFETIME = timedelta(hours=1)
MAX_PROGRESS_BYTES = 256_000

if DATABASE_URL == "sqlite://":  # in-memory, for tests
    engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False}, poolclass=StaticPool)
elif DATABASE_URL.startswith("sqlite"):
    engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
else:
    engine = create_engine(DATABASE_URL)

hasher = PasswordHasher()
DUMMY_HASH = hasher.hash("not-a-real-password")


def now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def digest(token: str) -> str:
    """Only hashes of session and reset tokens are stored, so a database leak does not leak sessions."""
    return hashlib.sha256(token.encode()).hexdigest()


# ---------- Tables ----------

class User(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    email: str = Field(unique=True, index=True)
    password_hash: str
    is_adult: bool
    created_at: datetime = Field(default_factory=now)


class UserSession(SQLModel, table=True):
    token_hash: str = Field(primary_key=True)
    user_id: int = Field(index=True, foreign_key="user.id")
    last_seen: datetime = Field(default_factory=now)


class UserData(SQLModel, table=True):
    user_id: int = Field(primary_key=True, foreign_key="user.id")
    settings: str = "{}"
    progress: str = "{}"


class ResetToken(SQLModel, table=True):
    token_hash: str = Field(primary_key=True)
    user_id: int = Field(index=True, foreign_key="user.id")
    expires_at: datetime


class Report(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    lesson_id: str
    part: int
    text: str
    created_at: datetime = Field(default_factory=now)


class ContactMessage(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    email: str
    message: str
    created_at: datetime = Field(default_factory=now)


class EventCount(SQLModel, table=True):
    """Daily aggregate counts only. There is no row per learner."""
    day: date = Field(primary_key=True)
    lesson_id: str = Field(primary_key=True)
    part: int = Field(primary_key=True)
    kind: str = Field(primary_key=True)
    count: int = 0


class SettingCount(SQLModel, table=True):
    """How many times a setting was changed to a value, per day (README §10). No row per learner."""
    day: date = Field(primary_key=True)
    key: str = Field(primary_key=True)
    value: str = Field(primary_key=True)
    count: int = 0


class SurveyResponse(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    module_id: str
    clear: int | None
    next_step: int | None
    hardest: str
    created_at: datetime = Field(default_factory=now)


SQLModel.metadata.create_all(engine)


def db():
    with Session(engine) as s:
        yield s


# ---------- Request bodies ----------

ID = r"^[a-z0-9-]{1,64}$"


class Signup(BaseModel):
    email: str = PField(max_length=254)
    password: str = PField(max_length=1000)
    isAdult: bool


class Login(BaseModel):
    email: str = PField(max_length=254)
    password: str = PField(max_length=1000)


class Forgot(BaseModel):
    email: str = PField(max_length=254)


class Reset(BaseModel):
    token: str = PField(max_length=200)
    password: str = PField(max_length=1000)


class ReportIn(BaseModel):
    lessonId: str = PField(pattern=ID)
    part: int = PField(ge=1, le=100)
    text: str = PField(default="", max_length=2000)


class ContactIn(BaseModel):
    email: str = PField(default="", max_length=254)
    message: str = PField(min_length=1, max_length=5000)


class EventIn(BaseModel):
    lessonId: str = PField(pattern=ID)
    part: int = PField(ge=1, le=100)
    kind: Literal["view", "retry", "hint", "reveal", "complete"]


class SettingChangeIn(BaseModel):
    key: str = PField(max_length=32)
    value: str = PField(pattern=r"^[A-Za-z0-9.]{1,16}$")


class SurveyIn(BaseModel):
    moduleId: str = PField(pattern=ID)
    clear: int | None = PField(default=None, ge=0, le=4)
    nextStep: int | None = PField(default=None, ge=0, le=3)
    hardest: str = PField(default="", max_length=2000)


SETTING_KEYS = {
    "theme", "mode", "textSize", "spacing", "motion", "sound", "focusMode",
    "decorativeImages", "feedbackDetail", "hints", "progressDisplay", "lineSpacing", "lessonView",
}


# ---------- Helpers ----------

def fail(status: int, code: str):
    """Errors carry a short code; the web app turns each code into a plain-language message."""
    raise HTTPException(status_code=status, detail=code)


def normalise_email(email: str) -> str:
    email = email.strip().lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        fail(400, "email")
    return email


# ponytail: in-memory, per process. Move to the database or Redis when running more than one API process.
_attempts: dict[str, list[float]] = defaultdict(list)


def rate_limit(request: Request, email: str, limit: int = 10, window: float = 15 * 60):
    key = f"{request.client.host if request.client else '?'}|{email}"
    cutoff = time.time() - window
    _attempts[key] = [t for t in _attempts[key] if t > cutoff]
    if len(_attempts[key]) >= limit:
        fail(429, "tooMany")
    _attempts[key].append(time.time())


def start_session(s: Session, response: Response, user_id: int):
    token = secrets.token_urlsafe(32)
    s.add(UserSession(token_hash=digest(token), user_id=user_id))
    s.commit()
    set_cookie(response, token)


def set_cookie(response: Response, token: str):
    response.set_cookie(
        COOKIE, token, max_age=int(SESSION_LIFETIME.total_seconds()),
        httponly=True, samesite="lax", secure=COOKIE_SECURE, path="/api",
    )


def current_user(request: Request, response: Response, s: Session = Depends(db)) -> User:
    token = request.cookies.get(COOKIE)
    session = s.get(UserSession, digest(token)) if token else None
    user = s.get(User, session.user_id) if session else None
    if not session or not user:
        fail(401, "signedOut")
    session.last_seen = now()
    s.add(session)
    s.commit()
    set_cookie(response, token)  # rolling renewal
    return user


def user_data(s: Session, user_id: int) -> UserData:
    return s.get(UserData, user_id) or UserData(user_id=user_id)


def merge_progress(a: dict[str, Any], b: dict[str, Any]) -> dict[str, Any]:
    """Same rule as web/src/progress/progress.ts mergeProgress: the newer copy of each lesson wins; days are a union."""
    lessons = dict(a.get("lessons") or {})
    for lesson_id, lp in (b.get("lessons") or {}).items():
        if not isinstance(lp, dict):
            continue
        if lesson_id not in lessons or lp.get("updatedAt", 0) > lessons[lesson_id].get("updatedAt", 0):
            lessons[lesson_id] = lp
    out: dict[str, Any] = {"lessons": lessons, "days": sorted(set(a.get("days") or []) | set(b.get("days") or []))}
    lasts = [x for x in (a.get("last"), b.get("last")) if isinstance(x, dict)]
    if lasts:
        out["last"] = max(lasts, key=lambda x: x.get("at", 0))
    return out


def send_reset_email(to: str, link: str):
    body = (
        "You asked for a link to choose a new password for Calm CS.\n\n"
        f"Open this link to choose a new password:\n{link}\n\n"
        "The link works for 1 hour. If you did not ask for this link, you do not need to do anything. "
        "Your password stays the same.\n"
    )
    host = os.environ.get("SMTP_HOST")
    if not host:
        log.warning("SMTP_HOST is not set. Password reset link for %s: %s", to, link)
        return
    msg = EmailMessage()
    msg["Subject"] = "Choose a new password for Calm CS"
    msg["From"] = os.environ.get("SMTP_FROM", "no-reply@example.org")
    msg["To"] = to
    msg.set_content(body)
    with smtplib.SMTP(host, int(os.environ.get("SMTP_PORT", "587"))) as smtp:
        smtp.starttls()
        if os.environ.get("SMTP_USER"):
            smtp.login(os.environ["SMTP_USER"], os.environ.get("SMTP_PASSWORD", ""))
        smtp.send_message(msg)


# ---------- App ----------

app = FastAPI(title="Calm CS API", docs_url="/api/docs", openapi_url="/api/openapi.json")
api = APIRouter(prefix="/api")


@app.middleware("http")
async def same_origin_only(request: Request, call_next):
    """CSRF protection: browsers send Origin on writes; refuse writes from other sites. Cookies are also SameSite=Lax."""
    origin = request.headers.get("origin")
    if request.method not in ("GET", "HEAD", "OPTIONS") and origin and origin not in ALLOWED_ORIGINS:
        return JSONResponse({"detail": "origin"}, status_code=403)
    return await call_next(request)


@api.post("/auth/signup")
def signup(body: Signup, request: Request, response: Response, s: Session = Depends(db)):
    # TODO(legal): the 18+ check is a self-declaration. India DPDP rules (verifiable parental consent for under-18s;
    # no tracking or behavioural monitoring of children, from 14 May 2027) need review before any public launch.
    if body.isAdult is not True:
        fail(400, "adult")
    if len(body.password) < 10:
        fail(400, "password")
    email = normalise_email(body.email)
    rate_limit(request, email)
    if s.exec(select(User).where(User.email == email)).first():
        fail(409, "exists")
    user = User(email=email, password_hash=hasher.hash(body.password), is_adult=True)
    s.add(user)
    s.commit()
    s.refresh(user)
    s.add(UserData(user_id=user.id))
    start_session(s, response, user.id)
    return {"email": email}


@api.post("/auth/login")
def login(body: Login, request: Request, response: Response, s: Session = Depends(db)):
    email = body.email.strip().lower()
    rate_limit(request, email)
    user = s.exec(select(User).where(User.email == email)).first()
    try:
        # Verify against a dummy hash when there is no user, so the response time does not reveal which emails exist.
        hasher.verify(user.password_hash if user else DUMMY_HASH, body.password)
    except (VerifyMismatchError, InvalidHashError):
        fail(401, "login")
    if not user:
        fail(401, "login")
    start_session(s, response, user.id)
    return {"email": user.email}


@api.post("/auth/logout", status_code=204)
def logout(request: Request, response: Response, s: Session = Depends(db)):
    token = request.cookies.get(COOKIE)
    if token:
        s.exec(delete(UserSession).where(UserSession.token_hash == digest(token)))
        s.commit()
    response.delete_cookie(COOKIE, path="/api")


@api.post("/auth/forgot", status_code=204)
def forgot(body: Forgot, request: Request, s: Session = Depends(db)):
    email = body.email.strip().lower()
    rate_limit(request, email, limit=5)
    user = s.exec(select(User).where(User.email == email)).first()
    if user:  # Same response either way, so this does not reveal which emails have accounts.
        token = secrets.token_urlsafe(32)
        s.add(ResetToken(token_hash=digest(token), user_id=user.id, expires_at=now() + RESET_LIFETIME))
        s.commit()
        send_reset_email(user.email, f"{APP_URL}/account/reset?token={token}")


@api.post("/auth/reset")
def reset(body: Reset, request: Request, response: Response, s: Session = Depends(db)):
    rate_limit(request, "reset")
    row = s.get(ResetToken, digest(body.token))
    if not row or row.expires_at < now():
        fail(400, "token")
    if len(body.password) < 10:
        fail(400, "password")
    user = s.get(User, row.user_id)
    user.password_hash = hasher.hash(body.password)
    s.add(user)
    # A new password signs out every other device and uses up every reset link.
    s.exec(delete(UserSession).where(UserSession.user_id == user.id))
    s.exec(delete(ResetToken).where(ResetToken.user_id == user.id))
    s.commit()
    start_session(s, response, user.id)
    return {"email": user.email}


@api.get("/me")
def me(user: User = Depends(current_user)):
    return {"email": user.email}


@api.get("/me/data")
def get_data(user: User = Depends(current_user), s: Session = Depends(db)):
    d = user_data(s, user.id)
    progress = json.loads(d.progress)
    return {"progress": progress if progress.get("lessons") is not None else None, "settings": json.loads(d.settings) or None}


@api.put("/me/progress", status_code=204)
async def put_progress(request: Request, user: User = Depends(current_user), s: Session = Depends(db)):
    raw = await request.body()
    if len(raw) > MAX_PROGRESS_BYTES:
        fail(413, "tooLarge")
    incoming = json.loads(raw or b"{}")
    if not isinstance(incoming, dict) or not isinstance(incoming.get("lessons", {}), dict) or not isinstance(incoming.get("days", []), list):
        fail(400, "shape")
    d = user_data(s, user.id)
    d.progress = json.dumps(merge_progress(json.loads(d.progress), incoming))
    s.add(d)
    s.commit()


@api.put("/me/settings", status_code=204)
def put_settings(body: dict[str, str], user: User = Depends(current_user), s: Session = Depends(db)):
    d = user_data(s, user.id)
    # Only known UI preferences are stored (README §10: preferences, never disability data).
    d.settings = json.dumps({k: v[:32] for k, v in body.items() if k in SETTING_KEYS})
    s.add(d)
    s.commit()


@api.delete("/me", status_code=204)
def delete_me(response: Response, user: User = Depends(current_user), s: Session = Depends(db)):
    for table in (UserSession, ResetToken, UserData):
        s.exec(delete(table).where(table.user_id == user.id))
    s.delete(user)
    s.commit()
    response.delete_cookie(COOKIE, path="/api")


@api.post("/reports", status_code=204)
def report(body: ReportIn, s: Session = Depends(db)):
    s.add(Report(lesson_id=body.lessonId, part=body.part, text=body.text))
    s.commit()


@api.post("/contact", status_code=204)
def contact(body: ContactIn, s: Session = Depends(db)):
    if not body.message.strip():
        fail(400, "empty")
    s.add(ContactMessage(email=body.email.strip(), message=body.message))
    s.commit()


@api.post("/events", status_code=204)
def event(body: EventIn, s: Session = Depends(db)):
    # One atomic upsert, so two identical events arriving at the same time cannot both insert a row.
    dialect = postgresql if engine.dialect.name == "postgresql" else sqlite
    stmt = dialect.insert(EventCount).values(day=date.today(), lesson_id=body.lessonId, part=body.part, kind=body.kind, count=1)
    s.exec(stmt.on_conflict_do_update(index_elements=["day", "lesson_id", "part", "kind"], set_={"count": EventCount.count + 1}))
    s.commit()


@api.post("/settings-usage", status_code=204)
def settings_usage(body: SettingChangeIn, user: User = Depends(current_user), s: Session = Depends(db)):
    # Requires a signed-in (18+) account so no counts are collected about children (README §10, §13).
    # The count itself stores no user id.
    if body.key not in SETTING_KEYS:
        fail(400, "key")
    dialect = postgresql if engine.dialect.name == "postgresql" else sqlite
    stmt = dialect.insert(SettingCount).values(day=date.today(), key=body.key, value=body.value, count=1)
    s.exec(stmt.on_conflict_do_update(index_elements=["day", "key", "value"], set_={"count": SettingCount.count + 1}))
    s.commit()


@api.post("/survey", status_code=204)
def survey(body: SurveyIn, s: Session = Depends(db)):
    s.add(SurveyResponse(module_id=body.moduleId, clear=body.clear, next_step=body.nextStep, hardest=body.hardest))
    s.commit()


app.include_router(api)
