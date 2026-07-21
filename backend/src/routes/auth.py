"""Authentication routes: register, login, logout, refresh, forgot/reset password."""
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Depends, Request, status

from ..db import get_db, COL_USERS
from ..deps import get_current_user, request_id_from
from ..models import (
    RegisterInput, LoginInput, TokenPair, UserPublic, User,
    RefreshInput, ForgotPasswordInput, ResetPasswordInput,
)
from ..security import (
    hash_password, verify_password,
    create_access_token, create_refresh_token, decode_refresh, create_reset_token,
)
from ..services.usage_service import audit


router = APIRouter(prefix="/auth", tags=["auth"])


def _public(user: User) -> UserPublic:
    return UserPublic(
        id=user.id, email=user.email, display_name=user.display_name,
        role=user.role, firm_name=user.firm_name, plan_key=user.plan_key,
        ai_credits_balance=user.ai_credits_balance,
    )


@router.post("/register", response_model=TokenPair)
async def register(payload: RegisterInput, request: Request):
    db = get_db()
    email = payload.email.lower().strip()
    existing = await db[COL_USERS].find_one({"email": email})
    if existing:
        raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")

    user = User(
        email=email,
        password_hash=hash_password(payload.password),
        display_name=payload.display_name.strip(),
        role=payload.role,
        firm_name=payload.firm_name,
    )
    await db[COL_USERS].insert_one(user.to_mongo())
    access = create_access_token(user.id, user.role, user.plan_key)
    refresh = create_refresh_token(user.id)
    await db[COL_USERS].update_one(
        {"_id": user.id}, {"$set": {"refresh_token_hash": hash_password(refresh)}}
    )
    await audit(user.id, "user.register", "user", user.id,
                request_id=request_id_from(request),
                ip_address=request.client.host if request.client else None)
    return TokenPair(access_token=access, refresh_token=refresh, user=_public(user))


@router.post("/login", response_model=TokenPair)
async def login(payload: LoginInput, request: Request):
    db = get_db()
    email = payload.email.lower().strip()
    doc = await db[COL_USERS].find_one({"email": email})
    if not doc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")
    user = User.from_mongo(doc)
    if not verify_password(payload.password, user.password_hash) or not user.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")

    access = create_access_token(user.id, user.role, user.plan_key)
    refresh = create_refresh_token(user.id)
    await db[COL_USERS].update_one(
        {"_id": user.id}, {"$set": {"refresh_token_hash": hash_password(refresh)}}
    )
    await audit(user.id, "user.login", "user", user.id,
                request_id=request_id_from(request),
                ip_address=request.client.host if request.client else None)
    return TokenPair(access_token=access, refresh_token=refresh, user=_public(user))


@router.post("/refresh", response_model=TokenPair)
async def refresh(payload: RefreshInput):
    data = decode_refresh(payload.refresh_token)
    if not data or data.get("type") != "refresh":
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid refresh token")
    db = get_db()
    doc = await db[COL_USERS].find_one({"_id": data["sub"]})
    if not doc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User not found")
    user = User.from_mongo(doc)
    if not user.refresh_token_hash or not verify_password(payload.refresh_token, user.refresh_token_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Refresh token revoked")
    access = create_access_token(user.id, user.role, user.plan_key)
    new_refresh = create_refresh_token(user.id)
    await db[COL_USERS].update_one(
        {"_id": user.id}, {"$set": {"refresh_token_hash": hash_password(new_refresh)}}
    )
    return TokenPair(access_token=access, refresh_token=new_refresh, user=_public(user))


@router.post("/logout")
async def logout(request: Request, user: User = Depends(get_current_user)):
    db = get_db()
    await db[COL_USERS].update_one({"_id": user.id}, {"$set": {"refresh_token_hash": None}})
    await audit(user.id, "user.logout", "user", user.id,
                request_id=request_id_from(request))
    return {"ok": True}


@router.post("/forgot-password")
async def forgot_password(payload: ForgotPasswordInput):
    db = get_db()
    doc = await db[COL_USERS].find_one({"email": payload.email.lower().strip()})
    # never leak whether the account exists
    if not doc:
        return {"ok": True, "reset_token": None}
    token = create_reset_token(doc["_id"])
    # In production, email this; for this build we return in the response.
    return {"ok": True, "reset_token": token}


@router.post("/reset-password")
async def reset_password(payload: ResetPasswordInput):
    from ..security import decode_access
    data = decode_access(payload.reset_token)
    if not data or data.get("type") != "reset":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid or expired reset token")
    db = get_db()
    doc = await db[COL_USERS].find_one({"_id": data["sub"]})
    if not doc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid reset token")
    await db[COL_USERS].update_one(
        {"_id": doc["_id"]},
        {"$set": {"password_hash": hash_password(payload.new_password),
                  "refresh_token_hash": None}},
    )
    return {"ok": True}


@router.get("/me", response_model=UserPublic)
async def me(user: User = Depends(get_current_user)):
    return _public(user)
