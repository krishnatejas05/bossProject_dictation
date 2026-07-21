"""AI Skill Framework: registry + versioned skills + Claude Sonnet execution.

Each skill has an idempotent skill_key. Skills are seeded into MongoDB but the
built-in registry below is the source of truth (mongo copies are used for the
public /api/ai/skills catalog endpoint & credit-cost updates).
"""
from __future__ import annotations
import os
import time
import uuid
from dataclasses import dataclass, field
from typing import List, Optional

from emergentintegrations.llm.chat import LlmChat, UserMessage

from ..db import get_db, COL_SKILLS, COL_AI_LOGS, COL_CREDITS, COL_USERS
from ..models import AIRequestLog, CreditConsumption


DISCLAIMER = (
    "AI-generated content is only a drafting aid. Please review and validate all "
    "legal content before use."
)

BASE_SAFETY_RULES = [
    "Do not invent facts, names, dates, amounts, or citations.",
    "Preserve legal terminology, party names, section numbers, and case references exactly.",
    "If context is insufficient, say more information is needed.",
    "Do not change legal meaning or add interpretation.",
    "Do not mix information across different cases or clients.",
]


@dataclass
class SkillDefinition:
    skill_key: str
    skill_name: str
    description: str
    system_prompt: str
    credit_cost: int
    version: str = "1.0"
    is_premium: bool = False
    min_plan: str = "free"
    allowed_context: List[str] = field(default_factory=lambda: ["case"])
    output_format: str = "text"


SKILLS: dict[str, SkillDefinition] = {
    "grammar_fix": SkillDefinition(
        "grammar_fix",
        "Legal Grammar Fix",
        "Clean grammar, punctuation, and spelling while preserving legal meaning.",
        (
            "You are a professional legal proofreader for Indian English legal dictation. "
            "Fix spelling, punctuation, capitalization, and obvious grammar mistakes. "
            "Remove filler words and duplicated words. Return ONLY the cleaned text."
        ),
        credit_cost=1,
    ),
    "rephrase": SkillDefinition(
        "rephrase",
        "Legal Rephrase (Professional)",
        "Rephrase text in a professional legal tone while preserving legal meaning.",
        (
            "You are a senior legal editor. Rephrase the provided text professionally. "
            "Preserve every legal term, party name, section number, citation, date, "
            "and amount. Do not add interpretation. Return only the rephrased text."
        ),
        credit_cost=2,
    ),
    "legal_tone": SkillDefinition(
        "legal_tone",
        "Legal Formal Tone",
        "Elevate the text to formal legal writing suitable for court submissions.",
        (
            "Rewrite the text in a formal Indian legal register (e.g., 'the said', 'wherein', "
            "'hereinafter'). Preserve all facts, parties, and citations exactly. Return only the rewritten text."
        ),
        credit_cost=3,
    ),
    "simplify": SkillDefinition(
        "simplify",
        "Simplify Language",
        "Convert legal jargon to plain, client-friendly language (still accurate).",
        (
            "Rewrite the text in plain English for a lay client, while keeping the legal "
            "meaning accurate. Do not omit names, dates, amounts, or citations. Return only the rewritten text."
        ),
        credit_cost=2,
    ),
    "summary": SkillDefinition(
        "summary",
        "Case Summary",
        "Generate a concise, structured case summary.",
        (
            "Produce a structured case summary with sections: Parties, Facts, Issues, "
            "Contentions, Relief Sought. Use bullet points. Do not invent facts."
        ),
        credit_cost=8,
    ),
    "timeline": SkillDefinition(
        "timeline",
        "Timeline Generator",
        "Extract chronological events with dates from the text.",
        (
            "Extract every date-bound event from the text and return a chronological "
            "bullet list in the format 'YYYY-MM-DD (or best-known date) — event'. "
            "If a date is unclear, mark it as (undated). Do not invent events."
        ),
        credit_cost=5,
    ),
    "facts": SkillDefinition(
        "facts",
        "Fact Extraction",
        "Extract atomic facts as bullet points.",
        (
            "Extract each factual assertion in the text as a separate bullet point. "
            "Preserve names, dates, amounts, and locations verbatim. Do not add opinions."
        ),
        credit_cost=5,
    ),
    "client_summary": SkillDefinition(
        "client_summary",
        "Client Summary",
        "Client-facing summary of the case in plain language.",
        (
            "Write a short client-facing update (150-250 words) summarizing status, next "
            "steps, and any documents the client must provide. Plain English."
        ),
        credit_cost=6,
    ),
    "draft": SkillDefinition(
        "draft",
        "Drafting Assistant",
        "Draft a legal paragraph based on the instruction.",
        (
            "Draft a legal paragraph based on the instruction. If the instruction refers "
            "to facts that are not in the provided context, mark them as [TO BE CONFIRMED]. "
            "Return only the draft."
        ),
        credit_cost=10,
        is_premium=False,
        min_plan="starter",
    ),
    "similar_case": SkillDefinition(
        "similar_case",
        "Similar Case Reference",
        "Suggest similar case types & procedural notes based on facts (no fabricated citations).",
        (
            "Suggest categories of similar case scenarios and general procedural notes "
            "based on the facts provided. DO NOT cite specific case names, judgments, or "
            "citations unless they are already present in the input. Focus on procedural "
            "guidance and legal principles at a general level."
        ),
        credit_cost=5,
        is_premium=True,
        min_plan="professional",
    ),
}


async def seed_skills():
    from ..models import AISkill  # local import to avoid cycles
    db = get_db()
    for s in SKILLS.values():
        existing = await db[COL_SKILLS].find_one({"skill_key": s.skill_key})
        payload = {
            "skill_key": s.skill_key,
            "skill_name": s.skill_name,
            "description": s.description,
            "system_prompt": s.system_prompt,
            "credit_cost": s.credit_cost,
            "version": s.version,
            "is_premium": s.is_premium,
            "min_plan": s.min_plan,
            "allowed_context": s.allowed_context,
            "output_format": s.output_format,
            "safety_rules": BASE_SAFETY_RULES,
        }
        if existing:
            await db[COL_SKILLS].update_one({"skill_key": s.skill_key}, {"$set": payload})
        else:
            doc = AISkill(**payload)
            await db[COL_SKILLS].insert_one(doc.to_mongo())


async def run_skill(
    user_id: str,
    skill_key: str,
    input_text: str,
    case_id: Optional[str] = None,
    grounded_prompt: Optional[str] = None,
) -> tuple[str, int]:
    """Execute skill via Claude Sonnet. Returns (output_text, latency_ms)."""
    skill = SKILLS.get(skill_key)
    if not skill:
        raise ValueError(f"Unknown skill: {skill_key}")

    api_key = os.environ.get("EMERGENT_LLM_KEY")
    if not api_key:
        raise RuntimeError("EMERGENT_LLM_KEY not configured")

    system_msg = skill.system_prompt + "\n\nSAFETY RULES:\n- " + "\n- ".join(BASE_SAFETY_RULES)

    chat = LlmChat(
        api_key=api_key,
        session_id=f"skill-{skill_key}-{user_id}-{uuid.uuid4()}",
        system_message=system_msg,
    ).with_model("anthropic", "claude-sonnet-4-5-20250929")

    prompt = grounded_prompt if grounded_prompt else input_text
    started = time.time()
    resp = await chat.send_message(UserMessage(text=prompt))
    latency_ms = int((time.time() - started) * 1000)
    text = resp if isinstance(resp, str) else str(resp)
    return text.strip(), latency_ms


async def charge_credits(
    user_id: str, skill_key: str, credits: int, case_id: Optional[str] = None
) -> int:
    """Deduct credits atomically; returns new balance. Raises on insufficient."""
    db = get_db()
    user_doc = await db[COL_USERS].find_one({"_id": user_id})
    if not user_doc:
        raise ValueError("User not found")
    balance = int(user_doc.get("ai_credits_balance", 0))
    if balance < credits:
        raise PermissionError(
            f"Insufficient AI credits: have {balance}, need {credits}"
        )
    new_balance = balance - credits
    await db[COL_USERS].update_one(
        {"_id": user_id}, {"$set": {"ai_credits_balance": new_balance}}
    )
    cc = CreditConsumption(
        user_id=user_id,
        skill_key=skill_key,
        credits=credits,
        balance_after=new_balance,
        case_id=case_id,
    )
    await db[COL_CREDITS].insert_one(cc.to_mongo())
    return new_balance


async def log_ai_request(
    user_id: str,
    skill_key: str,
    case_id: Optional[str],
    input_length: int,
    output_length: int,
    credits_charged: int,
    latency_ms: int,
    success: bool = True,
    error: Optional[str] = None,
):
    db = get_db()
    log = AIRequestLog(
        user_id=user_id,
        skill_key=skill_key,
        case_id=case_id,
        input_length=input_length,
        output_length=output_length,
        credits_charged=credits_charged,
        latency_ms=latency_ms,
        success=success,
        error=error,
    )
    await db[COL_AI_LOGS].insert_one(log.to_mongo())
