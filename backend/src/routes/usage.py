"""Usage, billing history, audit trail routes."""
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status

from ..db import get_db, COL_USAGE, COL_INVOICES, COL_AUDIT, COL_AI_LOGS, COL_CREDITS
from ..deps import get_current_user, require_roles
from ..models import User
from ..services.usage_service import get_or_create_current_usage


router = APIRouter(tags=["usage-billing-audit"])


def _normalize(doc: dict) -> dict:
    """Convert Mongo `_id` (string UUID in our schema) to `id`."""
    if not doc:
        return doc
    out = dict(doc)
    if "_id" in out:
        out["id"] = out.pop("_id")
    return out


def _normalize_list(docs: list) -> list:
    return [_normalize(d) for d in docs]


@router.get("/usage/current")
async def usage_current(user: User = Depends(get_current_user)):
    doc = await get_or_create_current_usage(user.id)
    return _normalize(doc)


@router.get("/usage/history")
async def usage_history(user: User = Depends(get_current_user)):
    docs = await get_db()[COL_USAGE].find({"user_id": user.id}).sort("period_start", -1).to_list(24)
    return _normalize_list(docs)


@router.get("/billing/invoices")
async def invoices(user: User = Depends(get_current_user)):
    docs = await get_db()[COL_INVOICES].find({"user_id": user.id}).sort("created_at", -1).to_list(100)
    return _normalize_list(docs)


@router.get("/billing/usage")
async def billing_usage(user: User = Depends(get_current_user)):
    doc = await get_or_create_current_usage(user.id)
    return _normalize(doc)


@router.post("/billing/webhook")
async def stripe_webhook_stub(payload: dict):
    """MOCKED Stripe webhook. In production, verify signature + handle events:
    - checkout.session.completed
    - customer.subscription.created / updated / deleted
    - invoice.paid / invoice.payment_failed
    """
    return {"received": True, "mocked": True}


@router.get("/audit/logs")
async def audit_logs(
    user: User = Depends(get_current_user),
    limit: int = 100,
    mine_only: bool = True,
):
    q = {"user_id": user.id} if (mine_only or user.role != "admin") else {}
    docs = await get_db()[COL_AUDIT].find(q).sort("timestamp", -1).to_list(min(limit, 500))
    return _normalize_list(docs)


@router.get("/ai/logs")
async def ai_logs(user: User = Depends(get_current_user), limit: int = 100):
    docs = await get_db()[COL_AI_LOGS].find({"user_id": user.id}).sort("created_at", -1).to_list(min(limit, 500))
    return _normalize_list(docs)


@router.get("/admin/analytics")
async def admin_analytics(user: User = Depends(require_roles("admin"))):
    """SaaS admin analytics dashboard data."""
    db = get_db()
    total_users = await db["users"].count_documents({})
    active_subs = await db["subscriptions"].count_documents({"status": "active"})
    total_cases = await db["cases"].count_documents({})
    total_docs = await db["documents"].count_documents({})
    total_chunks = await db["document_chunks"].count_documents({})

    plans = {p["plan_key"]: p async for p in db["subscription_plans"].find({})}
    mrr = 0
    plan_dist: dict[str, int] = {}
    async for s in db["subscriptions"].find({"status": "active"}):
        pk = s.get("plan_key", "free")
        plan_dist[pk] = plan_dist.get(pk, 0) + 1
        p = plans.get(pk)
        if p:
            mrr += int(p.get("price_monthly_inr", 0))
    arr = mrr * 12

    pipeline = [
        {"$group": {"_id": "$skill_key", "count": {"$sum": 1}, "credits": {"$sum": "$credits_charged"}}},
        {"$sort": {"count": -1}}, {"$limit": 10},
    ]
    top_skills = await db["ai_request_logs"].aggregate(pipeline).to_list(10)

    credits_this_month = 0
    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0).isoformat()
    async for cc in db["credit_consumptions"].find({"created_at": {"$gte": month_start}}):
        credits_this_month += int(cc.get("credits", 0))

    return {
        "total_users": total_users,
        "active_subscriptions": active_subs,
        "mrr_inr": mrr,
        "arr_inr": arr,
        "plan_distribution": plan_dist,
        "total_cases": total_cases,
        "total_documents": total_docs,
        "total_chunks": total_chunks,
        "credits_consumed_this_month": credits_this_month,
        "top_skills": top_skills,
    }
