"""FastAPI dependencies: get_current_user, role guards, request-id middleware."""
import uuid
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from typing import List

from .db import get_db, COL_USERS
from .models import User
from .security import decode_access

bearer_scheme = HTTPBearer(auto_error=False)


async def get_current_user(
    creds: HTTPAuthorizationCredentials = Depends(bearer_scheme),
) -> User:
    if not creds or not creds.credentials:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Missing bearer token")
    payload = decode_access(creds.credentials)
    if not payload or payload.get("type") != "access":
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired token")
    user_doc = await get_db()[COL_USERS].find_one({"_id": payload["sub"]})
    if not user_doc or not user_doc.get("is_active", True):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User not found or inactive")
    return User.from_mongo(user_doc)


def require_roles(*roles: str):
    async def dep(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, f"Requires role: {roles}")
        return user

    return dep


def request_id_from(request: Request) -> str:
    rid = request.headers.get("x-request-id") or request.state.__dict__.get("request_id")
    if not rid:
        rid = str(uuid.uuid4())
        request.state.request_id = rid
    return rid
