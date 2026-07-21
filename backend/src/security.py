"""Auth security: password hashing (bcrypt) + JWT (access/refresh)."""
import os
import bcrypt
import jwt
from datetime import datetime, timedelta, timezone
from typing import Optional


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt(rounds=12)).decode()


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode(), hashed.encode())
    except Exception:
        return False


def _secret_access() -> str:
    return os.environ["JWT_SECRET"]


def _secret_refresh() -> str:
    return os.environ["JWT_REFRESH_SECRET"]


def _alg() -> str:
    return os.environ.get("JWT_ALG", "HS256")


def create_access_token(user_id: str, role: str, plan_key: str = "free") -> str:
    ttl = int(os.environ.get("ACCESS_TOKEN_TTL_MIN", "60"))
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "role": role,
        "plan": plan_key,
        "type": "access",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=ttl)).timestamp()),
    }
    return jwt.encode(payload, _secret_access(), algorithm=_alg())


def create_refresh_token(user_id: str) -> str:
    days = int(os.environ.get("REFRESH_TOKEN_TTL_DAYS", "14"))
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "type": "refresh",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(days=days)).timestamp()),
    }
    return jwt.encode(payload, _secret_refresh(), algorithm=_alg())


def decode_access(token: str) -> Optional[dict]:
    try:
        return jwt.decode(token, _secret_access(), algorithms=[_alg()])
    except Exception:
        return None


def decode_refresh(token: str) -> Optional[dict]:
    try:
        return jwt.decode(token, _secret_refresh(), algorithms=[_alg()])
    except Exception:
        return None


def create_reset_token(user_id: str) -> str:
    """Short-lived reset token (15 min), signed with access secret."""
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "type": "reset",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=15)).timestamp()),
    }
    return jwt.encode(payload, _secret_access(), algorithm=_alg())
