# Architecture — Legal Dictation SaaS

## Stack (as deployed in Emergent)
- **Frontend:** React 19 + Vite/CRA + Tailwind + shadcn/ui + Framer Motion + Zustand + TipTap
- **Backend:** FastAPI (Python 3.11) with async Motor for MongoDB
- **Database:** MongoDB (equivalent role to PostgreSQL in the spec)
- **RAG:** BM25 lexical retrieval (`rank_bm25`) — drop-in replacement for pgvector; DocumentChunk schema is portable
- **LLM:** Claude Sonnet 4.5 via Emergent Universal Key + `emergentintegrations` SDK
- **STT:** Browser Web Speech API (English & Kannada). Azure Speech is a documented swap.

## Layering
```
backend/
├── server.py                          # FastAPI entrypoint, middleware, seeding
├── src/
│   ├── db.py                          # Motor client, ensure_indexes, collection names
│   ├── models.py                      # Pydantic BaseDocument + all domain models
│   ├── security.py                    # bcrypt + JWT (access + refresh)
│   ├── deps.py                        # get_current_user, require_roles, request-id
│   ├── logging_setup.py               # JSON logging, secret masking, request-id ctx
│   ├── seed.py                        # seed users + plans + skills
│   ├── services/
│   │   ├── ai_skills.py               # Skill registry, run_skill, charge_credits, log_ai_request
│   │   ├── rag_service.py             # retrieve_chunks (BM25), build_grounded_prompt
│   │   ├── document_extract.py        # PDF/DOCX/TXT extract + chunker
│   │   └── usage_service.py           # usage counters + audit trail
│   └── routes/
│       ├── auth.py         # /api/auth/*
│       ├── clients.py      # /api/clients/*
│       ├── cases.py        # /api/cases/* + /timeline
│       ├── documents.py    # /api/cases/{id}/documents/*
│       ├── rag.py          # /api/cases/{id}/rag/{query,stats}
│       ├── ai.py           # /api/ai/{skills,skills/run,rephrase,logs}
│       ├── subscriptions.py# /api/subscriptions/* (Stripe MOCKED)
│       ├── usage.py        # /api/usage, /api/billing, /api/audit, /api/admin/analytics
│       ├── transcripts.py  # /api/transcripts/*
│       └── legacy.py       # backward-compat /grammar/cleanup, /health, /
```

## Data model (MongoDB, string-UUID `_id`)
- User (roles: admin, lawyer, assistant; plan_key; ai_credits_balance)
- Client (owner_id, name, email, phone, company, notes)
- Case (owner_id, client_id?, title, case_number?, court?, status, tags[])
- Document (case_id, storage_path, mime_type, size_bytes, chunks_count)
- DocumentChunk (case_id, document_id, chunk_text, page_number, embedding_vector — kept empty; BM25 today, pgvector-ready)
- Transcript (case_id?, html, plain_text, language, duration_seconds)
- AISkill (skill_key, system_prompt, credit_cost, min_plan, is_premium, version)
- AIRequestLog (skill_key, credits_charged, latency_ms, success)
- AuditLog (user_id, action, entity_type, entity_id, request_id, ip_address, metadata)
- UsageRecord (per user, per month: minutes, credits, RAG queries, storage, uploads, exports)
- CreditConsumption (per skill call)
- Subscription / SubscriptionPlan / Invoice (Stripe MOCKED)

## Security
- bcrypt password hashing (rounds=12)
- JWT access (60m) + refresh (14d); refresh hashed at rest
- Bearer scheme; `get_current_user` and `require_roles` guards
- CORS driven from `CORS_ORIGINS` env
- Uploads: type + size validation (25MB, PDF/DOCX/TXT only)
- Structured logging masks passwords, tokens, JWT-shaped strings
- Every mutating action produces an audit log entry
- Case-scoped retrieval strictly filters by `owner_id`+`case_id`, preventing cross-case leakage

## RAG pipeline
```
Upload → extract (pypdf / python-docx / plain) → chunk (900 words, 150 overlap)
       → DocumentChunk documents (per case, per owner)

Query  → tokenize → BM25 rank against ONLY (case_id, owner_id) chunks
       → top-K + normalized scores → build_grounded_prompt(system_message, query, chunks)
       → Claude Sonnet 4.5 → answer + sources (with page numbers)
       → charge credits + usage_record + audit
```

## Frontend routes
- `/login`, `/register`
- `/dashboard` — stats + recent cases + recent AI activity
- `/cases` — grid + search + create-modal
- `/cases/:id` — tabs: Overview / Documents / Case KB (RAG) / Transcripts / Timeline
- `/dictation?case=…` — editor + AI skills panel + case-attach
- `/clients`
- `/subscription` — 5 plans + billing history (MOCKED)
- `/audit` — audit trail
- `/admin` — SaaS analytics (admin only)

## Migration notes
- **PostgreSQL/Prisma → MongoDB/Pydantic**: All models translate 1:1. Emergent runtime requires MongoDB; migrating to real PostgreSQL later requires only swapping the persistence layer.
- **pgvector → BM25**: `DocumentChunk.embedding_vector` field retained (kept empty) so backfilling embeddings later is a metadata-only migration. `services/rag_service.py:retrieve_chunks()` is the swap point.
- **Node.js/Express → FastAPI**: Route contracts follow the API spec exactly.
- **Winston/Pino → JSON logging + context-vars** in `logging_setup.py`.
