"""Transcript persistence routes (backs up the browser autosave)."""
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Depends, status
from typing import List, Optional

from ..db import get_db, COL_TRANSCRIPTS, COL_CASES
from ..deps import get_current_user
from ..models import Transcript, TranscriptInput, User
from ..services.usage_service import audit, bump_usage


router = APIRouter(prefix="/transcripts", tags=["transcripts"])


@router.get("", response_model=List[Transcript])
async def list_transcripts(case_id: Optional[str] = None, user: User = Depends(get_current_user)):
    q = {"owner_id": user.id}
    if case_id:
        q["case_id"] = case_id
    docs = await get_db()[COL_TRANSCRIPTS].find(q).sort("created_at", -1).to_list(200)
    return [Transcript.from_mongo(d) for d in docs]


@router.post("", response_model=Transcript, status_code=201)
async def save_transcript(payload: TranscriptInput, user: User = Depends(get_current_user)):
    db = get_db()
    if payload.case_id:
        case = await db[COL_CASES].find_one({"_id": payload.case_id, "owner_id": user.id})
        if not case:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid case_id")
    t = Transcript(owner_id=user.id, **payload.model_dump())
    await db[COL_TRANSCRIPTS].insert_one(t.to_mongo())
    minutes = round(payload.duration_seconds / 60.0, 2)
    await bump_usage(user.id, transcription_minutes=minutes)
    await audit(user.id, "transcript.save", "transcript", t.id,
                metadata={"case_id": payload.case_id, "duration_s": payload.duration_seconds})
    return t


@router.put("/{transcript_id}", response_model=Transcript)
async def update_transcript(transcript_id: str, payload: TranscriptInput, user: User = Depends(get_current_user)):
    db = get_db()
    doc = await db[COL_TRANSCRIPTS].find_one({"_id": transcript_id, "owner_id": user.id})
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Transcript not found")
    upd = payload.model_dump()
    upd["updated_at"] = datetime.now(timezone.utc).isoformat()
    await db[COL_TRANSCRIPTS].update_one({"_id": transcript_id}, {"$set": upd})
    new = await db[COL_TRANSCRIPTS].find_one({"_id": transcript_id})
    return Transcript.from_mongo(new)


@router.delete("/{transcript_id}")
async def delete_transcript(transcript_id: str, user: User = Depends(get_current_user)):
    db = get_db()
    doc = await db[COL_TRANSCRIPTS].find_one({"_id": transcript_id, "owner_id": user.id})
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Transcript not found")
    await db[COL_TRANSCRIPTS].delete_one({"_id": transcript_id})
    return {"ok": True}
