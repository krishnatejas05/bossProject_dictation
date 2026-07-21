"""Subscription & billing routes (Stripe intentionally deferred).

Billing is fully MOCKED in this iteration per user request. Endpoints follow the
spec so a real Stripe integration can be swapped in later. Plan upgrades are
allowed for testing (adjust credits + plan_key). All operations audit and update
usage as if they were real.
"""
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, HTTPException, Depends, status
from pydantic import BaseModel
from typing import List

from ..db import get_db, COL_PLANS, COL_SUBSCRIPTIONS, COL_INVOICES, COL_USERS
from ..deps import get_current_user
from ..models import SubscriptionPlan, Subscription, Invoice, User
from ..services.usage_service import audit


router = APIRouter(prefix="/subscriptions", tags=["subscriptions"])


PLANS_SEED = [
    {"plan_key": "free", "name": "Free", "tagline": "Get started with AI legal dictation",
     "price_monthly_inr": 0, "price_yearly_inr": 0, "cases_limit": 5, "storage_gb": 2,
     "transcription_minutes": 120, "ai_credits": 500, "sort_order": 0,
     "features": ["5 Cases", "5 Documents per Case", "PDF Export",
                  "120 min transcription/mo", "500 AI Credits/mo",
                  "Basic Grammar Correction", "2GB Storage"],
     "restrictions": ["No Team Sharing", "No RAG", "No Legal Skills",
                       "No AI Drafting", "No DOCX Export"], "is_popular": False},
    {"plan_key": "starter", "name": "Starter", "tagline": "For individual lawyers",
     "price_monthly_inr": 999, "price_yearly_inr": 9990, "cases_limit": 10, "storage_gb": 20,
     "transcription_minutes": 1200, "ai_credits": 2000, "sort_order": 1,
     "features": ["10 Cases", "20GB Storage", "20 hours transcription/mo",
                  "PDF + DOCX Export", "2,000 AI Credits/mo",
                  "Grammar Fix, Rephrase, Legal Tone"],
     "restrictions": ["No Team Collaboration", "Limited RAG"], "is_popular": False},
    {"plan_key": "professional", "name": "Professional", "tagline": "Independent advocates",
     "price_monthly_inr": 2499, "price_yearly_inr": 24990, "cases_limit": -1, "storage_gb": 100,
     "transcription_minutes": 6000, "ai_credits": 15000, "sort_order": 2,
     "features": ["Unlimited Cases", "100GB Storage", "100 hours transcription/mo",
                  "Full RAG", "Case Knowledge Base", "AI Rephrase",
                  "Legal Drafting", "Timeline Generator", "Fact Extraction",
                  "Case Summary", "Client Summary", "PDF + DOCX Export",
                  "15,000 AI Credits/mo"],
     "restrictions": [], "is_popular": True},
    {"plan_key": "law_firm", "name": "Law Firm", "tagline": "For small firms",
     "price_monthly_inr": 7499, "price_yearly_inr": 74990, "cases_limit": -1, "storage_gb": 500,
     "transcription_minutes": 12000, "ai_credits": 50000, "sort_order": 3,
     "features": ["10 Users", "Shared Cases + RAG + KB",
                  "Team Collaboration", "Role Management", "Audit Logging",
                  "500GB Storage", "50,000 AI Credits/mo",
                  "Advanced Legal Skills", "Billing Dashboard"],
     "restrictions": [], "is_popular": False},
    {"plan_key": "enterprise", "name": "Enterprise", "tagline": "Custom for large firms",
     "price_monthly_inr": 0, "price_yearly_inr": 0, "cases_limit": -1, "storage_gb": 10240,
     "transcription_minutes": 60000, "ai_credits": 500000, "sort_order": 4,
     "features": ["Unlimited Users", "Dedicated DB + Storage + RAG Cluster",
                  "SSO / Azure Entra ID", "RBAC", "Compliance Controls",
                  "Custom Retention", "Dedicated Support", "API Access",
                  "Private Deployment Option"],
     "restrictions": [], "is_popular": False},
]


async def seed_plans():
    db = get_db()
    for p in PLANS_SEED:
        existing = await db[COL_PLANS].find_one({"plan_key": p["plan_key"]})
        if existing:
            await db[COL_PLANS].update_one({"plan_key": p["plan_key"]}, {"$set": p})
        else:
            doc = SubscriptionPlan(**p)
            await db[COL_PLANS].insert_one(doc.to_mongo())


@router.get("/plans", response_model=List[SubscriptionPlan])
async def list_plans():
    docs = await get_db()[COL_PLANS].find({}).sort("sort_order", 1).to_list(50)
    return [SubscriptionPlan.from_mongo(d) for d in docs]


@router.get("/me")
async def my_subscription(user: User = Depends(get_current_user)):
    db = get_db()
    sub = await db[COL_SUBSCRIPTIONS].find_one({"user_id": user.id})
    if not sub:
        # implicit free plan
        s = Subscription(user_id=user.id, plan_key="free")
        await db[COL_SUBSCRIPTIONS].insert_one(s.to_mongo())
        sub = s.to_mongo()
    plan = await db[COL_PLANS].find_one({"plan_key": sub["plan_key"]})
    return {"subscription": Subscription.from_mongo(sub), "plan": SubscriptionPlan.from_mongo(plan) if plan else None}


class ChangePlanInput(BaseModel):
    plan_key: str


@router.post("/upgrade")
async def upgrade(payload: ChangePlanInput, user: User = Depends(get_current_user)):
    return await _change_plan(user, payload.plan_key, action="upgrade")


@router.post("/downgrade")
async def downgrade(payload: ChangePlanInput, user: User = Depends(get_current_user)):
    return await _change_plan(user, payload.plan_key, action="downgrade")


@router.post("/cancel")
async def cancel(user: User = Depends(get_current_user)):
    db = get_db()
    await db[COL_SUBSCRIPTIONS].update_one(
        {"user_id": user.id}, {"$set": {"cancel_at_period_end": True, "status": "canceled"}}
    )
    await audit(user.id, "subscription.cancel", "subscription", user.id)
    return {"ok": True}


class CheckoutInput(BaseModel):
    plan_key: str
    billing_cycle: str = "monthly"  # or yearly


@router.post("/checkout")
async def checkout_mocked(payload: CheckoutInput, user: User = Depends(get_current_user)):
    """MOCKED Stripe checkout — activates plan immediately.

    In production, replace with a real Stripe Checkout Session that returns a
    hosted checkout URL. Webhooks would then set the plan on `checkout.session.completed`.
    """
    return await _change_plan(user, payload.plan_key, action="checkout")


async def _change_plan(user: User, plan_key: str, action: str):
    from ..models import new_id
    db = get_db()
    plan = await db[COL_PLANS].find_one({"plan_key": plan_key})
    if not plan:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Unknown plan")
    now = datetime.now(timezone.utc)
    period_end = now + timedelta(days=30)
    # Upsert subscription — MUST seed _id as UUID string on insert to satisfy schema
    await db[COL_SUBSCRIPTIONS].update_one(
        {"user_id": user.id},
        {
            "$setOnInsert": {"_id": new_id(), "created_at": now.isoformat()},
            "$set": {
                "user_id": user.id, "plan_key": plan_key, "status": "active",
                "current_period_start": now.isoformat(),
                "current_period_end": period_end.isoformat(),
                "cancel_at_period_end": False,
                "updated_at": now.isoformat(),
            },
        },
        upsert=True,
    )
    # Update user plan_key + top up credits to plan's monthly allowance
    await db[COL_USERS].update_one(
        {"_id": user.id},
        {"$set": {
            "plan_key": plan_key,
            "ai_credits_balance": int(plan["ai_credits"]),
            "ai_credits_period_start": now.isoformat(),
        }},
    )
    # Create a mock invoice
    inv = Invoice(
        user_id=user.id, amount_inr=int(plan["price_monthly_inr"]),
        plan_key=plan_key, period_start=now, period_end=period_end,
        number=f"INV-{now.strftime('%Y%m')}-{user.id[:6]}",
    )
    await db[COL_INVOICES].insert_one(inv.to_mongo())
    await audit(user.id, f"subscription.{action}", "subscription", plan_key)
    return {"ok": True, "plan_key": plan_key, "mocked": True}
