"""Pydantic models for all domain entities. Mongo-friendly via to_mongo/from_mongo."""
from __future__ import annotations
from datetime import datetime, timezone
from typing import Any, List, Optional, Literal
from pydantic import BaseModel, Field, ConfigDict, EmailStr
import uuid


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def new_id() -> str:
    return str(uuid.uuid4())


class BaseDocument(BaseModel):
    """Base model: uses string UUID `id` mapped to Mongo `_id`."""

    model_config = ConfigDict(populate_by_name=True, arbitrary_types_allowed=True)

    id: str = Field(default_factory=new_id, alias="_id")
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)

    def to_mongo(self) -> dict:
        d = self.model_dump(by_alias=True)
        # serialize datetimes to ISO strings for storage
        for k, v in list(d.items()):
            if isinstance(v, datetime):
                d[k] = v.isoformat()
        return d

    @classmethod
    def from_mongo(cls, doc: dict | None):
        if not doc:
            return None
        d = dict(doc)
        for k, v in list(d.items()):
            if isinstance(v, str) and k.endswith("_at"):
                try:
                    d[k] = datetime.fromisoformat(v)
                except Exception:
                    pass
        return cls(**d)


# ---------------- User & Auth ----------------
Role = Literal["admin", "lawyer", "assistant"]


class User(BaseDocument):
    email: EmailStr
    password_hash: str
    display_name: str
    role: Role = "lawyer"
    firm_name: Optional[str] = None
    is_active: bool = True
    email_verified: bool = True  # simplified for prototype
    refresh_token_hash: Optional[str] = None
    # SaaS defaults
    plan_key: str = "free"
    ai_credits_balance: int = 500
    ai_credits_period_start: datetime = Field(default_factory=utc_now)


class UserPublic(BaseModel):
    id: str
    email: str
    display_name: str
    role: Role
    firm_name: Optional[str] = None
    plan_key: str
    ai_credits_balance: int


class RegisterInput(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)
    display_name: str = Field(min_length=1, max_length=120)
    firm_name: Optional[str] = None
    role: Role = "lawyer"


class LoginInput(BaseModel):
    email: EmailStr
    password: str


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserPublic


class RefreshInput(BaseModel):
    refresh_token: str


class ForgotPasswordInput(BaseModel):
    email: EmailStr


class ResetPasswordInput(BaseModel):
    reset_token: str
    new_password: str = Field(min_length=8)


# ---------------- Client ----------------
class Client(BaseDocument):
    owner_id: str
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    company: Optional[str] = None
    notes: Optional[str] = None


class ClientInput(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    company: Optional[str] = None
    notes: Optional[str] = None


# ---------------- Case ----------------
CaseStatus = Literal["active", "on_hold", "closed", "archived"]


class Case(BaseDocument):
    owner_id: str
    client_id: Optional[str] = None
    title: str
    case_number: Optional[str] = None
    court: Optional[str] = None
    status: CaseStatus = "active"
    description: Optional[str] = None
    tags: List[str] = Field(default_factory=list)


class CaseInput(BaseModel):
    title: str = Field(min_length=1, max_length=300)
    client_id: Optional[str] = None
    case_number: Optional[str] = None
    court: Optional[str] = None
    status: CaseStatus = "active"
    description: Optional[str] = None
    tags: List[str] = Field(default_factory=list)


class CaseUpdate(BaseModel):
    title: Optional[str] = None
    client_id: Optional[str] = None
    case_number: Optional[str] = None
    court: Optional[str] = None
    status: Optional[CaseStatus] = None
    description: Optional[str] = None
    tags: Optional[List[str]] = None


# ---------------- Document ----------------
class Document(BaseDocument):
    case_id: str
    owner_id: str
    filename: str
    original_name: str
    mime_type: str
    size_bytes: int
    storage_path: str
    version: int = 1
    text_extracted: bool = False
    chunks_count: int = 0


# ---------------- DocumentChunk ----------------
class DocumentChunk(BaseDocument):
    case_id: str
    document_id: str
    owner_id: str
    chunk_index: int
    chunk_text: str
    page_number: Optional[int] = None
    metadata: dict = Field(default_factory=dict)
    # embedding vector kept as list[float]; blank for BM25 mode (retained for pgvector migration)
    embedding_vector: List[float] = Field(default_factory=list)


# ---------------- Transcript ----------------
class Transcript(BaseDocument):
    case_id: Optional[str] = None
    owner_id: str
    title: str
    html: str = ""
    plain_text: str = ""
    language: str = "en-IN"
    duration_seconds: int = 0


class TranscriptInput(BaseModel):
    title: str
    case_id: Optional[str] = None
    html: str = ""
    plain_text: str = ""
    language: str = "en-IN"
    duration_seconds: int = 0


# ---------------- Export Record ----------------
ExportFormat = Literal["pdf", "docx", "clipboard"]


class ExportRecord(BaseDocument):
    owner_id: str
    case_id: Optional[str] = None
    transcript_id: Optional[str] = None
    format: ExportFormat
    filename: str


# ---------------- AI Skill ----------------
class AISkill(BaseDocument):
    skill_key: str
    skill_name: str
    description: str
    system_prompt: str
    output_format: str = "text"
    allowed_context: List[str] = Field(default_factory=list)
    safety_rules: List[str] = Field(default_factory=list)
    credit_cost: int = 1
    version: str = "1.0"
    is_premium: bool = False
    min_plan: str = "free"


class AISkillRunInput(BaseModel):
    skill_key: str
    input_text: str
    case_id: Optional[str] = None
    use_rag: bool = False
    language: str = "en-IN"


class AISkillRunResponse(BaseModel):
    skill_key: str
    output: str
    credits_used: int
    credits_remaining: int
    grounded: bool = False
    sources: List[dict] = Field(default_factory=list)
    disclaimer: str


# ---------------- AI Request Log ----------------
class AIRequestLog(BaseDocument):
    user_id: str
    skill_key: str
    case_id: Optional[str] = None
    input_length: int
    output_length: int
    credits_charged: int
    latency_ms: int
    success: bool = True
    error: Optional[str] = None


# ---------------- Audit Log ----------------
class AuditLog(BaseDocument):
    user_id: str
    action: str
    entity_type: str
    entity_id: Optional[str] = None
    request_id: Optional[str] = None
    ip_address: Optional[str] = None
    metadata: dict = Field(default_factory=dict)
    timestamp: datetime = Field(default_factory=utc_now)


# ---------------- Usage & Billing ----------------
class UsageRecord(BaseDocument):
    user_id: str
    period_start: datetime
    period_end: datetime
    transcription_minutes: float = 0
    ai_credits_used: int = 0
    rag_queries: int = 0
    embeddings_generated: int = 0
    storage_consumed_bytes: int = 0
    documents_uploaded: int = 0
    exports_generated: int = 0


class CreditConsumption(BaseDocument):
    user_id: str
    skill_key: str
    credits: int
    balance_after: int
    case_id: Optional[str] = None


class SubscriptionPlan(BaseDocument):
    plan_key: str
    name: str
    tagline: str
    price_monthly_inr: int
    price_yearly_inr: int
    cases_limit: int  # -1 = unlimited
    storage_gb: int
    transcription_minutes: int
    ai_credits: int
    features: List[str]
    restrictions: List[str] = Field(default_factory=list)
    is_popular: bool = False
    sort_order: int = 0


class Subscription(BaseDocument):
    user_id: str
    plan_key: str = "free"
    status: Literal["active", "canceled", "past_due", "trialing"] = "active"
    stripe_customer_id: Optional[str] = None
    stripe_subscription_id: Optional[str] = None
    current_period_start: datetime = Field(default_factory=utc_now)
    current_period_end: Optional[datetime] = None
    cancel_at_period_end: bool = False


class Invoice(BaseDocument):
    user_id: str
    amount_inr: int
    status: Literal["paid", "open", "void", "uncollectible"] = "paid"
    plan_key: str
    period_start: datetime
    period_end: datetime
    number: str
