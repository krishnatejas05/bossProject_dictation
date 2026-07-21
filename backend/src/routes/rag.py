"""RAG: case knowledge base query and manual re-ingest."""
from fastapi import APIRouter, HTTPException, Depends, status
from pydantic import BaseModel

from ..db import get_db, COL_CASES, COL_CHUNKS, COL_DOCUMENTS
from ..deps import get_current_user
from ..models import User
from ..services.rag_service import retrieve_chunks, build_grounded_prompt
from ..services.ai_skills import run_skill, charge_credits, log_ai_request, DISCLAIMER, SKILLS
from ..services.usage_service import bump_usage, audit


router = APIRouter(prefix="/cases/{case_id}/rag", tags=["rag"])


class RagQueryInput(BaseModel):
    query: str
    top_k: int = 5


class RagQueryResponse(BaseModel):
    answer: str
    sources: list[dict]
    grounded: bool
    credits_used: int
    credits_remaining: int
    disclaimer: str


@router.post("/query", response_model=RagQueryResponse)
async def rag_query(case_id: str, payload: RagQueryInput, user: User = Depends(get_current_user)):
    db = get_db()
    case = await db[COL_CASES].find_one({"_id": case_id, "owner_id": user.id})
    if not case:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Case not found")

    top = await retrieve_chunks(case_id, user.id, payload.query, top_k=payload.top_k)
    grounded = len(top) > 0

    system_message = (
        "You are a legal research assistant answering strictly from the provided "
        "case knowledge base. Cite sources as [Source N] inline. If insufficient "
        "context, say so and ask for more information."
    )
    prompt = build_grounded_prompt(system_message, payload.query, top)

    # RAG query = 5 credits (per spec)
    credits = 5
    balance = await charge_credits(user.id, "rag_query", credits, case_id=case_id)

    try:
        output, latency = await run_skill(
            user.id, "summary",  # reuse skill runner for LLM call
            input_text=payload.query, case_id=case_id,
            grounded_prompt=prompt,
        )
    except Exception as e:
        # refund credits on failure
        await db["users"].update_one({"_id": user.id}, {"$inc": {"ai_credits_balance": credits}})
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, f"RAG query failed: {e}")

    await log_ai_request(user.id, "rag_query", case_id, len(payload.query), len(output), credits, latency, True)
    await bump_usage(user.id, rag_queries=1, ai_credits_used=credits)
    await audit(user.id, "rag.query", "case", case_id, metadata={"top_k": len(top)})

    return RagQueryResponse(
        answer=output,
        sources=[{"document_id": s["document_id"], "page_number": s.get("page_number"),
                  "score": s["normalized_score"],
                  "preview": s["chunk_text"][:220]} for s in top],
        grounded=grounded,
        credits_used=credits,
        credits_remaining=balance,
        disclaimer=DISCLAIMER,
    )


@router.get("/stats")
async def rag_stats(case_id: str, user: User = Depends(get_current_user)):
    db = get_db()
    case = await db[COL_CASES].find_one({"_id": case_id, "owner_id": user.id})
    if not case:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Case not found")
    docs = await db[COL_DOCUMENTS].count_documents({"case_id": case_id, "owner_id": user.id})
    chunks = await db[COL_CHUNKS].count_documents({"case_id": case_id, "owner_id": user.id})
    return {"case_id": case_id, "documents": docs, "chunks": chunks}
