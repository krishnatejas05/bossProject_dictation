"""Case management routes."""
import re
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Depends, Request, Query, status
from typing import List, Optional

from ..db import get_db, COL_CASES, COL_CLIENTS, COL_DOCUMENTS, COL_CHUNKS, COL_TRANSCRIPTS
from ..deps import get_current_user, request_id_from
from ..models import Case, CaseInput, CaseUpdate, User
from ..services.usage_service import audit


router = APIRouter(prefix="/cases", tags=["cases"])


async def _plan_allows_new_case(db, user: User) -> bool:
    """Free plan limit: 5 cases."""
    if user.plan_key not in ("free", "starter"):
        return True
    count = await db[COL_CASES].count_documents({"owner_id": user.id})
    limit = {"free": 5, "starter": 10}.get(user.plan_key, -1)
    return limit < 0 or count < limit


@router.get("", response_model=List[Case])
async def list_cases(
    user: User = Depends(get_current_user),
    q: Optional[str] = Query(None, description="Search title / case_number"),
    status_filter: Optional[str] = Query(None, alias="status"),
    client_id: Optional[str] = Query(None),
):
    filt: dict = {"owner_id": user.id}
    if status_filter:
        filt["status"] = status_filter
    if client_id:
        filt["client_id"] = client_id
    if q:
        qe = re.escape(q)
        filt["$or"] = [
            {"title": {"$regex": qe, "$options": "i"}},
            {"case_number": {"$regex": qe, "$options": "i"}},
            {"description": {"$regex": qe, "$options": "i"}},
        ]
    docs = await get_db()[COL_CASES].find(filt).sort("created_at", -1).to_list(500)
    return [Case.from_mongo(d) for d in docs]


@router.post("", response_model=Case, status_code=201)
async def create_case(payload: CaseInput, request: Request, user: User = Depends(get_current_user)):
    db = get_db()
    if not await _plan_allows_new_case(db, user):
        raise HTTPException(status.HTTP_402_PAYMENT_REQUIRED, "Workspace limit reached for your plan. Upgrade to add more.")
    if payload.client_id:
        c = await db[COL_CLIENTS].find_one({"_id": payload.client_id, "owner_id": user.id})
        if not c:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid client_id")
    case = Case(owner_id=user.id, **payload.model_dump())
    await db[COL_CASES].insert_one(case.to_mongo())
    await audit(user.id, "case.create", "case", case.id, request_id=request_id_from(request))
    return case


@router.get("/{case_id}", response_model=Case)
async def get_case(case_id: str, user: User = Depends(get_current_user)):
    doc = await get_db()[COL_CASES].find_one({"_id": case_id, "owner_id": user.id})
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Case not found")
    return Case.from_mongo(doc)


@router.put("/{case_id}", response_model=Case)
async def update_case(case_id: str, payload: CaseUpdate, request: Request, user: User = Depends(get_current_user)):
    db = get_db()
    doc = await db[COL_CASES].find_one({"_id": case_id, "owner_id": user.id})
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Case not found")
    upd = {k: v for k, v in payload.model_dump().items() if v is not None}
    upd["updated_at"] = datetime.now(timezone.utc).isoformat()
    await db[COL_CASES].update_one({"_id": case_id}, {"$set": upd})
    await audit(user.id, "case.update", "case", case_id, request_id=request_id_from(request))
    new = await db[COL_CASES].find_one({"_id": case_id})
    return Case.from_mongo(new)


@router.delete("/{case_id}")
async def delete_case(case_id: str, request: Request, user: User = Depends(get_current_user)):
    db = get_db()
    doc = await db[COL_CASES].find_one({"_id": case_id, "owner_id": user.id})
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Case not found")
    # cascade
    await db[COL_DOCUMENTS].delete_many({"case_id": case_id, "owner_id": user.id})
    await db[COL_CHUNKS].delete_many({"case_id": case_id, "owner_id": user.id})
    await db[COL_TRANSCRIPTS].delete_many({"case_id": case_id, "owner_id": user.id})
    await db[COL_CASES].delete_one({"_id": case_id})
    await audit(user.id, "case.delete", "case", case_id, request_id=request_id_from(request))
    return {"ok": True}


@router.get("/{case_id}/timeline")
async def case_timeline(case_id: str, user: User = Depends(get_current_user)):
    """Aggregated timeline of case events (documents, transcripts, exports)."""
    db = get_db()
    case_doc = await db[COL_CASES].find_one({"_id": case_id, "owner_id": user.id})
    if not case_doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Case not found")
    events: list[dict] = [{
        "ts": case_doc["created_at"],
        "type": "case.created",
        "title": f"Case created: {case_doc['title']}",
    }]
    async for d in db[COL_DOCUMENTS].find({"case_id": case_id}):
        events.append({"ts": d["created_at"], "type": "document.uploaded",
                       "title": f"Document uploaded: {d['original_name']}"})
    async for t in db[COL_TRANSCRIPTS].find({"case_id": case_id}):
        events.append({"ts": t["created_at"], "type": "transcript.saved",
                       "title": f"Transcript: {t['title']}"})
    events.sort(key=lambda x: x["ts"], reverse=True)
    return {"case_id": case_id, "events": events}
