"""Usage tracking + audit logging services."""
from datetime import datetime, timezone, timedelta
from typing import Optional

from ..db import get_db, COL_USAGE, COL_AUDIT
from ..models import UsageRecord, AuditLog


def _period_bounds(now: Optional[datetime] = None) -> tuple[datetime, datetime]:
    n = now or datetime.now(timezone.utc)
    start = n.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    if start.month == 12:
        end = start.replace(year=start.year + 1, month=1)
    else:
        end = start.replace(month=start.month + 1)
    return start, end


async def get_or_create_current_usage(user_id: str) -> dict:
    db = get_db()
    start, end = _period_bounds()
    doc = await db[COL_USAGE].find_one(
        {"user_id": user_id, "period_start": start.isoformat()}
    )
    if doc:
        return doc
    rec = UsageRecord(user_id=user_id, period_start=start, period_end=end)
    d = rec.to_mongo()
    await db[COL_USAGE].insert_one(d)
    return d


async def bump_usage(user_id: str, **increments: float | int):
    """Increment usage counters for current billing period."""
    if not increments:
        return
    db = get_db()
    start, _ = _period_bounds()
    await get_or_create_current_usage(user_id)
    inc = {k: v for k, v in increments.items() if v}
    if inc:
        await db[COL_USAGE].update_one(
            {"user_id": user_id, "period_start": start.isoformat()},
            {"$inc": inc, "$set": {"updated_at": datetime.now(timezone.utc).isoformat()}},
        )


async def audit(
    user_id: str,
    action: str,
    entity_type: str,
    entity_id: Optional[str] = None,
    request_id: Optional[str] = None,
    ip_address: Optional[str] = None,
    metadata: Optional[dict] = None,
):
    """Insert an audit log entry. Never store confidential content in metadata."""
    db = get_db()
    log = AuditLog(
        user_id=user_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        request_id=request_id,
        ip_address=ip_address,
        metadata=metadata or {},
    )
    await db[COL_AUDIT].insert_one(log.to_mongo())
