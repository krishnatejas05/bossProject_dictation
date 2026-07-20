from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
from pathlib import Path
from pydantic import BaseModel, Field
from datetime import datetime, timezone

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI(title="Legal Dictation Assistant API")
api_router = APIRouter(prefix="/api")

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ---------- Models ----------
class LoginRequest(BaseModel):
    username: str
    password: str

class LoginResponse(BaseModel):
    token: str
    username: str
    display_name: str

class GrammarCleanupRequest(BaseModel):
    text: str
    language: str = "en-IN"

class GrammarCleanupResponse(BaseModel):
    original: str
    cleaned: str

# ---------- Demo Auth (prototype only) ----------
DEMO_USERS = {
    "lawyer": {"password": "lawyer123", "display_name": "Advocate"},
    "admin": {"password": "admin123", "display_name": "Admin"},
}

@api_router.get("/")
async def root():
    return {"message": "Legal Dictation Assistant API"}

@api_router.post("/auth/login", response_model=LoginResponse)
async def login(payload: LoginRequest):
    user = DEMO_USERS.get(payload.username.strip().lower())
    if not user or user["password"] != payload.password:
        raise HTTPException(status_code=401, detail="Invalid username or password")
    token = f"demo-{uuid.uuid4()}"
    return LoginResponse(
        token=token,
        username=payload.username.strip().lower(),
        display_name=user["display_name"],
    )

# ---------- AI Grammar Cleanup ----------
@api_router.post("/grammar/cleanup", response_model=GrammarCleanupResponse)
async def ai_grammar_cleanup(payload: GrammarCleanupRequest):
    """
    Uses Claude Sonnet via Emergent LLM Key to clean grammar
    without changing legal meaning. Falls back to rule-based
    cleanup on any error so the UI never breaks.
    """
    text = payload.text or ""
    if not text.strip():
        return GrammarCleanupResponse(original=text, cleaned=text)

    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        api_key = os.environ.get("EMERGENT_LLM_KEY")
        if not api_key:
            raise RuntimeError("EMERGENT_LLM_KEY not configured")

        system_message = (
            "You are a professional legal proofreader for Indian English legal dictation. "
            "Your job is to clean up transcribed dictation while STRICTLY PRESERVING legal meaning. "
            "Rules:\n"
            "1. Fix spelling, punctuation, capitalization, and obvious grammar mistakes.\n"
            "2. Remove filler words (um, uh, you know) and duplicated words.\n"
            "3. Preserve legal terminology, party names, section numbers, case citations, dates, and amounts EXACTLY.\n"
            "4. Do NOT paraphrase, summarize, or add interpretation.\n"
            "5. Preserve paragraph breaks. Keep the same overall structure.\n"
            "6. Return ONLY the cleaned text. No preamble, no explanation, no markdown."
        )

        chat = LlmChat(
            api_key=api_key,
            session_id=f"grammar-{uuid.uuid4()}",
            system_message=system_message,
        ).with_model("anthropic", "claude-sonnet-4-5-20250929")

        user_msg = UserMessage(text=f"Clean this legal dictation text:\n\n{text}")
        response = await chat.send_message(user_msg)
        cleaned = (response or "").strip() if isinstance(response, str) else str(response).strip()
        if not cleaned:
            cleaned = text
        return GrammarCleanupResponse(original=text, cleaned=cleaned)
    except Exception as e:
        logger.exception("AI grammar cleanup failed, falling back to rule-based")
        # Rule-based fallback
        import re
        t = text
        t = re.sub(r"[ \t]+", " ", t)
        t = re.sub(r"\s+\n", "\n", t)
        t = re.sub(r"([.!?]){2,}", r"\1", t)
        t = re.sub(r"\s+([,.;:!?])", r"\1", t)
        def cap(m):
            return m.group(1) + m.group(2).upper()
        t = re.sub(r"(^|[.!?]\s+)([a-z])", cap, t)
        return GrammarCleanupResponse(original=text, cleaned=t.strip())


# Health check for storage collection (kept minimal)
@api_router.get("/health")
async def health():
    return {"status": "ok", "time": datetime.now(timezone.utc).isoformat()}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
