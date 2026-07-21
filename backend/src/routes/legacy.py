"""Legacy compatibility routes (kept working during migration):
- POST /api/grammar/cleanup  (still used by existing Dictation page)
- GET  /api/health
"""
import os
import re
import uuid
from fastapi import APIRouter
from pydantic import BaseModel
from datetime import datetime, timezone


router = APIRouter(tags=["legacy"])


class GrammarCleanupIn(BaseModel):
    text: str
    language: str = "en-IN"


class GrammarCleanupOut(BaseModel):
    original: str
    cleaned: str


@router.post("/grammar/cleanup", response_model=GrammarCleanupOut)
async def grammar_cleanup(payload: GrammarCleanupIn):
    text = payload.text or ""
    if not text.strip():
        return GrammarCleanupOut(original=text, cleaned=text)
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        api_key = os.environ.get("EMERGENT_LLM_KEY")
        if not api_key:
            raise RuntimeError("EMERGENT_LLM_KEY not configured")
        system_msg = (
            "You are a professional legal proofreader for Indian English legal dictation. "
            "Fix spelling, punctuation, capitalisation and obvious grammar mistakes. "
            "Remove filler words and duplicated words. Preserve legal terminology, "
            "party names, section numbers, case citations, dates, and amounts EXACTLY. "
            "Return ONLY the cleaned text."
        )
        chat = LlmChat(
            api_key=api_key,
            session_id=f"grammar-{uuid.uuid4()}",
            system_message=system_msg,
        ).with_model("anthropic", "claude-sonnet-4-5-20250929")
        resp = await chat.send_message(UserMessage(text=f"Clean this legal dictation:\n\n{text}"))
        cleaned = resp.strip() if isinstance(resp, str) else str(resp).strip()
        return GrammarCleanupOut(original=text, cleaned=cleaned or text)
    except Exception:
        # rule-based fallback
        t = text
        t = re.sub(r"[ \t]+", " ", t)
        t = re.sub(r"\s+\n", "\n", t)
        t = re.sub(r"([.!?]){2,}", r"\1", t)
        t = re.sub(r"\s+([,.;:!?])", r"\1", t)
        t = re.sub(r"(^|[.!?]\s+)([a-z])", lambda m: m.group(1) + m.group(2).upper(), t)
        return GrammarCleanupOut(original=text, cleaned=t.strip())


@router.get("/health")
async def health():
    return {"status": "ok", "time": datetime.now(timezone.utc).isoformat()}


@router.get("/")
async def root():
    return {"message": "Legal Dictation SaaS API", "version": "2.0"}
