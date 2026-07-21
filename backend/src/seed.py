"""Seed data: default admin, demo lawyer/assistant, plans, AI skills."""
from datetime import datetime, timezone

from .db import get_db, COL_USERS
from .models import User
from .security import hash_password
from .services.ai_skills import seed_skills
from .routes.subscriptions import seed_plans

SEED_USERS = [
    {"email": "admin@dictly.legal", "password": "Admin@12345",
     "display_name": "Admin", "role": "admin", "firm_name": "Dictly Legal",
     "plan_key": "enterprise", "ai_credits_balance": 100000},
    {"email": "lawyer@dictly.legal", "password": "Lawyer@12345",
     "display_name": "Advocate Priya Nair", "role": "lawyer", "firm_name": "Nair & Co.",
     "plan_key": "professional", "ai_credits_balance": 15000},
    {"email": "assistant@dictly.legal", "password": "Assist@12345",
     "display_name": "Legal Assistant", "role": "assistant", "firm_name": "Nair & Co.",
     "plan_key": "starter", "ai_credits_balance": 2000},
]


async def seed_users():
    db = get_db()
    for u in SEED_USERS:
        exists = await db[COL_USERS].find_one({"email": u["email"]})
        if exists:
            # idempotent: refresh password + role + plan for demo consistency
            await db[COL_USERS].update_one(
                {"email": u["email"]},
                {"$set": {
                    "password_hash": hash_password(u["password"]),
                    "role": u["role"],
                    "display_name": u["display_name"],
                    "firm_name": u["firm_name"],
                    "plan_key": u["plan_key"],
                    "ai_credits_balance": u["ai_credits_balance"],
                    "is_active": True, "email_verified": True,
                    "updated_at": datetime.now(timezone.utc).isoformat(),
                }},
            )
            continue
        user = User(
            email=u["email"],
            password_hash=hash_password(u["password"]),
            display_name=u["display_name"],
            role=u["role"],
            firm_name=u["firm_name"],
            plan_key=u["plan_key"],
            ai_credits_balance=u["ai_credits_balance"],
        )
        await db[COL_USERS].insert_one(user.to_mongo())


async def run_all_seeds():
    await seed_users()
    await seed_plans()
    await seed_skills()
