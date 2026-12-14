"""Stdlib-only authentication: scrypt password hashes + HMAC-signed bearer tokens."""
import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import threading
import time
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

DATA = Path(__file__).resolve().parent.parent / "data"
USERS = DATA / "users.json"
SECRET_FILE = DATA / "auth_secret.key"
TOKEN_TTL = 12 * 3600
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
DEMO = ("admin@demo.local", "Demo@12345")
DEMO_ACCOUNTS = [("Demo Admin", "admin@demo.local", "admin"), ("Demo Contributor", "contributor@demo.local", "contributor"),
                 ("Demo Student", "student@demo.local", "student")]
AUDIT = DATA / "audit.log.jsonl"

# Roles are cumulative upward: each role = previous role's permissions + its own.
_BASE = {
    "guest": ["search:run", "syllabus:scan", "graph:view", "compare:run", "chat:use", "eval:view", "roadmap:create", "meta:view"],
    "student": ["drafts:create"],
    "contributor": ["applications:create", "applications:update_own", "applications:delete_own"],
    "admin": ["applications:update_any", "applications:delete_any", "gaps:clear", "threshold:set", "users:manage", "audit:view"],
}
ROLE_ORDER = ["guest", "student", "contributor", "admin"]
ROLE_PERMISSIONS: dict = {}
_acc: list = []
for _r in ROLE_ORDER:
    _acc = _acc + _BASE[_r]
    ROLE_PERMISSIONS[_r] = list(_acc)
ASSIGNABLE = ["student", "contributor", "admin"]


def permissions_for(role) -> list:
    return list(ROLE_PERMISSIONS.get(role if role in ROLE_PERMISSIONS else "student", []))

_lock = threading.Lock()
_fails: dict = {}
router = APIRouter()


def _secret() -> bytes:
    env = os.environ.get("AUTH_SECRET")
    if env:
        return env.encode()
    with _lock:
        if not SECRET_FILE.exists():
            DATA.mkdir(parents=True, exist_ok=True)
            SECRET_FILE.write_text(secrets.token_hex(32))
        return SECRET_FILE.read_text().strip().encode()


def _hash(pw: str, salt: bytes) -> str:
    return hashlib.scrypt(pw.encode(), salt=salt, n=2 ** 14, r=8, p=1, dklen=32).hex()


def _load() -> list:
    try:
        return json.loads(USERS.read_text(encoding="utf-8"))
    except Exception:
        return []


def _save(users: list):
    DATA.mkdir(parents=True, exist_ok=True)
    tmp = USERS.with_suffix(".tmp")
    tmp.write_text(json.dumps(users, indent=1), encoding="utf-8")
    os.replace(tmp, USERS)


def _make_user(users, name, email, pw, role):
    salt = secrets.token_bytes(16)
    u = {"id": "u" + secrets.token_hex(4), "name": name, "email": email, "salt": salt.hex(),
         "hash": _hash(pw, salt), "role": role, "created": time.strftime("%Y-%m-%dT%H:%M:%S")}
    users.append(u)
    return u


def seed_demo():
    if os.environ.get("AUTH_SEED_DEMO", "1") == "0":
        return
    with _lock:
        users = _load()
        have = {u["email"] for u in users}
        missing = [d for d in DEMO_ACCOUNTS if d[1] not in have]
        for name, email, role in missing:
            _make_user(users, name, email, DEMO[1], role)
        if missing:
            _save(users)


seed_demo()


def _b64(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).decode().rstrip("=")


def _unb64(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def make_token(u: dict) -> str:
    body = _b64(json.dumps({"sub": u["id"], "role": u["role"], "exp": int(time.time()) + TOKEN_TTL}).encode())
    sig = _b64(hmac.new(_secret(), body.encode(), hashlib.sha256).digest())
    return f"{body}.{sig}"


def _verify(tok: str):
    try:
        body, sig = tok.split(".", 1)
        good = _b64(hmac.new(_secret(), body.encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(sig, good):
            return None
        p = json.loads(_unb64(body))
        if p["exp"] < time.time():
            return None
        return p
    except Exception:
        return None


def _public(u):
    return {"id": u["id"], "name": u["name"], "email": u["email"], "role": u["role"], "permissions": permissions_for(u["role"])}


def get_optional_user(request: Request):
    h = request.headers.get("authorization", "")
    if not h.lower().startswith("bearer "):
        return None
    p = _verify(h[7:].strip())
    if not p:
        return None
    for u in _load():
        if u["id"] == p["sub"]:
            return _public(u)  # role is read fresh from the store
    return None


def _ip(request):
    return request.client.host if request is not None and request.client else None


def audit(request, user, action, target="", detail=""):
    """Append one JSON line to the audit log (thread-safe, never raises)."""
    rec = {"ts": time.strftime("%Y-%m-%dT%H:%M:%S"), "user_id": (user or {}).get("id"), "user_name": (user or {}).get("name"),
           "role": (user or {}).get("role", "guest"), "action": action, "target": str(target)[:200], "detail": str(detail)[:300],
           "ip": _ip(request)}
    try:
        with _lock:
            AUDIT.parent.mkdir(parents=True, exist_ok=True)
            with open(AUDIT, "a", encoding="utf-8") as f:
                f.write(json.dumps(rec) + "\n")
    except Exception:
        pass


def read_audit(limit=100) -> list:
    limit = max(1, min(int(limit), 500))
    try:
        with _lock:
            size = AUDIT.stat().st_size
            with open(AUDIT, "rb") as f:
                f.seek(max(0, size - 512 * 1024))
                raw = f.read().decode("utf-8", "ignore")
    except FileNotFoundError:
        return []
    out = []
    for ln in reversed(raw.splitlines()):
        try:
            out.append(json.loads(ln))
        except Exception:
            continue
        if len(out) >= limit:
            break
    return out


def require_user(user=Depends(get_optional_user)):
    if not user:
        raise HTTPException(401, "Please sign in to do this")
    return user


def require_admin(user=Depends(require_user)):
    if user["role"] != "admin":
        raise HTTPException(403, "Admin access required")
    return user


PERM_VERB = {
    "drafts:create": "create AI drafts", "applications:create": "add applications",
    "applications:update_own": "edit applications", "applications:delete_own": "delete applications",
    "applications:update_any": "edit any application", "applications:delete_any": "delete any application",
    "gaps:clear": "clear the gaps log", "threshold:set": "change the match threshold",
    "users:manage": "manage users", "audit:view": "view the audit log",
}


def has_perm(user, perm) -> bool:
    return bool(user) and perm in permissions_for(user.get("role"))


def require_permission(perm: str):
    def dep(request: Request, user=Depends(get_optional_user)):
        if not user:
            raise HTTPException(401, "Please sign in to do this")
        if perm not in permissions_for(user["role"]):
            audit(request, user, "permission_denied", f"{request.method} {request.url.path}", perm)
            raise HTTPException(403, f"You do not have permission to {PERM_VERB.get(perm, perm)}")
        return user
    return dep


class SignupReq(BaseModel):
    name: str
    email: str
    password: str


class LoginReq(BaseModel):
    email: str
    password: str


@router.post("/api/auth/signup")
async def signup(r: SignupReq, request: Request):
    name, email = r.name.strip(), r.email.strip().lower()
    if not name:
        raise HTTPException(400, "Name is required")
    if not EMAIL_RE.match(email):
        raise HTTPException(400, "Enter a valid email address")
    if len(r.password) < 8:
        raise HTTPException(400, "Password must be at least 8 characters")
    with _lock:
        users = _load()
        if any(u["email"] == email for u in users):
            raise HTTPException(409, "An account with this email already exists")
        u = _make_user(users, name[:80], email, r.password, "student" if any(x.get("role") == "admin" for x in users) else "admin")
        _save(users)
    audit(request, _public(u), "signup", email, f"role={u['role']}")
    return {"token": make_token(u), "user": _public(u)}


@router.post("/api/auth/login")
async def login(r: LoginReq, request: Request):
    email = r.email.strip().lower()
    key = f"{request.client.host if request.client else '-'}|{email}"
    now = time.time()
    with _lock:
        recent = [t for t in _fails.get(key, []) if now - t < 300]
        _fails[key] = recent
        if len(recent) >= 5:
            raise HTTPException(429, "Too many failed attempts. Try again in a few minutes.")
        u = next((x for x in _load() if x["email"] == email), None)
    ok = False
    if u:
        ok = hmac.compare_digest(_hash(r.password, bytes.fromhex(u["salt"])), u["hash"])
    else:
        _hash(r.password, b"0" * 16)  # equalize timing
    if not ok:
        with _lock:
            _fails.setdefault(key, []).append(time.time())
        audit(request, None, "login_failed", email)
        raise HTTPException(401, "Invalid email or password")
    with _lock:
        _fails.pop(key, None)
    audit(request, _public(u), "login", email)
    return {"token": make_token(u), "user": _public(u)}


@router.get("/api/auth/me")
async def me(user=Depends(require_user)):
    return {"user": user}


@router.get("/api/auth/roles")
async def roles():
    return {"roles": ROLE_PERMISSIONS}


@router.get("/api/audit")
async def get_audit(limit: int = 100, user=Depends(require_permission("audit:view"))):
    return read_audit(limit)


def _admin_view(u):
    return {"id": u["id"], "name": u["name"], "email": u["email"], "role": u["role"], "created": u.get("created")}


class RoleReq(BaseModel):
    role: str


@router.get("/api/admin/users")
async def admin_users(user=Depends(require_permission("users:manage"))):
    return [_admin_view(u) for u in _load()]


@router.patch("/api/admin/users/{uid}")
async def admin_set_role(uid: str, r: RoleReq, request: Request, user=Depends(require_permission("users:manage"))):
    if r.role not in ASSIGNABLE:
        raise HTTPException(400, f"Role must be one of: {', '.join(ASSIGNABLE)}")
    with _lock:
        users = _load()
        t = next((x for x in users if x["id"] == uid), None)
        if not t:
            raise HTTPException(404, "User not found")
        if t["id"] == user["id"]:
            raise HTTPException(400, "You cannot change your own role")
        if t["role"] == "admin" and r.role != "admin" and sum(1 for x in users if x["role"] == "admin") <= 1:
            raise HTTPException(409, "Cannot demote the last admin")
        old, t["role"] = t["role"], r.role
        _save(users)
    audit(request, user, "role_change", f"{t['email']}", f"{old} -> {r.role}")
    return _admin_view(t)


@router.delete("/api/admin/users/{uid}")
async def admin_delete_user(uid: str, request: Request, user=Depends(require_permission("users:manage"))):
    with _lock:
        users = _load()
        t = next((x for x in users if x["id"] == uid), None)
        if not t:
            raise HTTPException(404, "User not found")
        if t["id"] == user["id"]:
            raise HTTPException(400, "You cannot delete your own account")
        if t["role"] == "admin" and sum(1 for x in users if x["role"] == "admin") <= 1:
            raise HTTPException(409, "Cannot delete the last admin")
        _save([x for x in users if x["id"] != uid])
    audit(request, user, "user_delete", t["email"], f"role={t['role']}")
    return {"ok": True}


@router.post("/api/auth/logout")
async def logout():
    return {"ok": True}
