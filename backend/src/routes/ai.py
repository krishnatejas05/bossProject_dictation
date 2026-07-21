"""AI Skills routes: catalog + run."""
from fastapi import APIRouter, HTTPException, Depends, status
from typing import List

from ..db import get_db, COL_SKILLS, COL_CASES
from ..deps import get_current_user
from ..models import AISkill, AISkillRunInput, AISkillRunResponse, User
from ..services.ai_skills import (
    SKILLS, run_skill, charge_credits, log_ai_request, DISCLAIMER,
)
from ..services.rag_service import retrieve_chunks, build_grounded_prompt
from ..services.usage_service import bump_usage, audit


router = APIRouter(prefix="/ai", tags=["ai"])


@router.get("/skills", response_model=List[AISkill])
async def list_skills(user: User = Depends(get_current_user)):
    docs = await get_db()[COL_SKILLS].find({}).sort("credit_cost", 1).to_list(200)
    return [AISkill.from_mongo(d) for d in docs]


_PLAN_RANK = {"free": 0, "starter": 1, "professional": 2, "law_firm": 3, "enterprise": 4}


@router.post("/skills/run", response_model=AISkillRunResponse)
async def run_ai_skill(payload: AISkillRunInput, user: User = Depends(get_current_user)):
    skill = SKILLS.get(payload.skill_key)
    if not skill:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Unknown skill: {payload.skill_key}")
    if _PLAN_RANK.get(user.plan_key, 0) < _PLAN_RANK.get(skill.min_plan, 0):
        raise HTTPException(
            status.HTTP_402_PAYMENT_REQUIRED,
            f"Skill '{skill.skill_name}' requires plan '{skill.min_plan}' or higher.",
        )
    if not payload.input_text or not payload.input_text.strip():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "input_text is required")

    grounded_prompt = None
    sources: list[dict] = []
    grounded = False
    if payload.use_rag and payload.case_id:
        db = get_db()
        case = await db[COL_CASES].find_one({"_id": payload.case_id, "owner_id": user.id})
        if not case:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid case_id")
        top = await retrieve_chunks(payload.case_id, user.id, payload.input_text, top_k=5)
        grounded = len(top) > 0
        if grounded:
            grounded_prompt = build_grounded_prompt(skill.system_prompt, payload.input_text, top)
            sources = [
                {"document_id": s["document_id"], "page_number": s.get("page_number"),
                 "score": s["normalized_score"], "preview": s["chunk_text"][:200]}
                for s in top
            ]

    # charge credits up front
    credits = skill.credit_cost
    balance = await charge_credits(user.id, skill.skill_key, credits, case_id=payload.case_id)
    try:
        output, latency = await run_skill(
            user.id, skill.skill_key, payload.input_text, payload.case_id, grounded_prompt
        )
    except Exception as e:
        # refund
        db = get_db()
        await db["users"].update_one({"_id": user.id}, {"$inc": {"ai_credits_balance": credits}})
        await log_ai_request(user.id, skill.skill_key, payload.case_id, len(payload.input_text), 0, credits, 0, False, str(e))
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, f"AI skill failed: {e}")

    await log_ai_request(user.id, skill.skill_key, payload.case_id, len(payload.input_text), len(output), credits, latency, True)
    await bump_usage(user.id, ai_credits_used=credits, rag_queries=1 if grounded else 0)
    await audit(user.id, "ai.skill.run", "skill", skill.skill_key,
                metadata={"case_id": payload.case_id, "grounded": grounded, "credits": credits})

    return AISkillRunResponse(
        skill_key=skill.skill_key,
        output=output,
        credits_used=credits,
        credits_remaining=balance,
        grounded=grounded,
        sources=sources,
        disclaimer=DISCLAIMER,
    )


# Convenience alias per API spec
@router.post("/rephrase", response_model=AISkillRunResponse)
async def rephrase(payload: dict, user: User = Depends(get_current_user)):
    ip = AISkillRunInput(
        skill_key="rephrase",
        input_text=payload.get("text", ""),
        case_id=payload.get("case_id"),
        use_rag=bool(payload.get("use_rag")),
        language=payload.get("language", "en-IN"),
    )
    return await run_ai_skill(ip, user)  # type: ignore
