"""MongoDB async connection, bootstrap, and index management."""
import os
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

_client: AsyncIOMotorClient | None = None
_db: AsyncIOMotorDatabase | None = None


def get_client() -> AsyncIOMotorClient:
    global _client
    if _client is None:
        _client = AsyncIOMotorClient(os.environ["MONGO_URL"])
    return _client


def get_db() -> AsyncIOMotorDatabase:
    global _db
    if _db is None:
        _db = get_client()[os.environ["DB_NAME"]]
    return _db


# Collection accessors (single source of truth for names)
COL_USERS = "users"
COL_CLIENTS = "clients"
COL_CASES = "cases"
COL_DOCUMENTS = "documents"
COL_CHUNKS = "document_chunks"
COL_TRANSCRIPTS = "transcripts"
COL_EXPORTS = "export_records"
COL_SKILLS = "ai_skills"
COL_AI_LOGS = "ai_request_logs"
COL_AUDIT = "audit_logs"
COL_USAGE = "usage_records"
COL_CREDITS = "credit_consumptions"
COL_SUBSCRIPTIONS = "subscriptions"
COL_PLANS = "subscription_plans"
COL_INVOICES = "invoices"
COL_ORGS = "organizations"


async def ensure_indexes():
    db = get_db()
    await db[COL_USERS].create_index("email", unique=True)
    await db[COL_CLIENTS].create_index([("owner_id", 1), ("name", 1)])
    await db[COL_CASES].create_index([("owner_id", 1), ("created_at", -1)])
    await db[COL_CASES].create_index("client_id")
    await db[COL_DOCUMENTS].create_index([("case_id", 1), ("created_at", -1)])
    await db[COL_CHUNKS].create_index([("case_id", 1), ("document_id", 1)])
    await db[COL_CHUNKS].create_index([("chunk_text", "text")])
    await db[COL_AUDIT].create_index([("user_id", 1), ("timestamp", -1)])
    await db[COL_USAGE].create_index([("user_id", 1), ("period_start", -1)])
    await db[COL_AI_LOGS].create_index([("user_id", 1), ("created_at", -1)])
    await db[COL_SKILLS].create_index("skill_key", unique=True)
    await db[COL_PLANS].create_index("plan_key", unique=True)
    await db[COL_SUBSCRIPTIONS].create_index("user_id", unique=True)
