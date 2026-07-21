# Dictly Legal — AI Legal Operating System (PRD)

## Original Problem Statement (summary)
Transform an existing Legal Dictation prototype into a production-ready SaaS platform
for lawyers, legal assistants, and firms. Deliver end-to-end phases 0–14: assessment,
DB+ORM, auth, cases, document upload, RAG, AI legal skills, usage tracking, subscription
billing, audit logs, Docker, Jenkins CI/CD, Kubernetes, monitoring, and premium UI/UX.

## Stack (as deployed in Emergent)
- Frontend: React 19 + CRA + Tailwind + shadcn/ui + Framer Motion + Zustand + TipTap
- Backend: FastAPI + Motor (MongoDB)
- LLM: Claude Sonnet 4.5 via Emergent Universal Key
- RAG: BM25 (rank_bm25) — pgvector-portable schema retained
- STT: Browser Web Speech API (English + Kannada)
- Payments: MOCKED (Stripe scaffolded but not enabled this iteration)

## User Personas
- **Advocate (lawyer)**: dictates & drafts inside a **workspace**; uploads reference files that the AI reads; runs AI skills grounded in those files.
- **Assistant**: uploads reference files, edits transcripts, cannot manage billing.
- **Admin**: manages users, sees analytics, audit logs for the whole firm.

## Simplified UX model (2026-02-20)
- **Workspaces = folders**: one workspace per matter, only a name (no client, case-number, court, tags, status). Rename inline.
- **Reference files** are uploaded per-workspace (PDF/DOCX/TXT ≤25 MB). Drag-drop.
- **AI grounding is per-workspace**: the "Ground answer in this workspace's reference files" toggle in the AI Skills panel scopes retrieval to just this folder.
- **Unified workspace page**: editor on the left, References + AI Skills on the right, action bar at the bottom.
- Sidebar reduced to: Dashboard · Workspaces · Subscription · Audit Log · (Admin).

## Core capabilities
1. Auth (register/login/refresh/forgot/reset), JWT+refresh, RBAC (admin/lawyer/assistant)
2. Cases: CRUD + search + timeline + client link
3. Clients: CRUD
4. Documents: PDF/DOCX/TXT upload (25 MB, auto-index into case knowledge base)
5. RAG: case-scoped BM25 retrieval, grounded prompts with source citations
6. AI Skills framework: 10 seeded skills (grammar_fix, rephrase, legal_tone, simplify,
   summary, timeline, facts, client_summary, draft, similar_case) — versioned, credit-priced,
   plan-gated
7. Dictation editor (existing) + AI Skills side panel + save-to-case
8. Usage tracking: credits, minutes, RAG queries, storage, uploads, exports
9. Subscription plans (5 tiers) + billing history (MOCKED Stripe)
10. Audit trail (every mutating action, request IDs, no confidential content)
11. Admin SaaS analytics: MRR/ARR, plan distribution, top skills, credits usage
12. Docker / docker-compose / Jenkinsfile / K8s manifests / monitoring docs

## Implementation status (2026-02-20)
- ✅ Phase 0 assessment (documented in `docs/architecture/README.md`)
- ✅ Phase 1 DB layer (Motor + Pydantic BaseDocument + indexes + seed)
- ✅ Phase 2 Auth (JWT+refresh, bcrypt, RBAC, forgot/reset, /me)
- ✅ Phase 3 Cases (CRUD, search with ReDoS-safe regex, timeline, client link, plan limit)
- ✅ Phase 4 Documents (upload validation, storage abstraction, auto-ingest)
- ✅ Phase 5 RAG (case-scoped BM25, grounded prompts, sources, no cross-case leak)
- ✅ Phase 6 AI Skills (registry + Claude Sonnet 4.5 + credit charging + refund on failure)
- ✅ Phase 7 Usage tracking (per-user monthly usage record + credit consumption ledger)
- ✅ Phase 8 Subscriptions (5 plans + upgrade/downgrade/cancel/checkout — MOCKED; upsert seeds UUID `_id`)
- ✅ Phase 9 Logging & Audit (structured JSON, secret masking, request-id, audit trail, /audit/logs)
- ✅ Phase 10 Docker (backend + frontend Dockerfiles + docker-compose)
- ✅ Phase 11 Jenkinsfile (checkout → lint → test → build → scan → push → deploy → rollback)
- ✅ Phase 12 K8s manifests (deployments, services, HPA, ingress, secrets, PVC)
- ✅ Phase 13 Monitoring docs (App Insights + Prometheus + Grafana)
- ✅ Phase 14 Premium UI (sidebar shell, animated pages, credits badge, popular plan, badges, empty states)
- ✅ Testing agent iteration 1: 34/34 backend + all frontend flows passing after fix

## Prioritized backlog (P0/P1/P2)
### P1
- Real Stripe integration (replace mocked checkout / cancel / webhook)
- Real embedding-based retrieval (openai/text-embedding-3-small or sentence-transformers) to complement BM25
- Team collaboration (organizations table + membership + shared cases)
- Azure Speech-to-Text integration (backend token exchange)

### P2
- ~~Dark mode toggle~~ ✅ (2026-02-20) — `next-themes` provider, header toggle, persisted per-user in localStorage, dark palette for all pages
- Similar case retrieval with grounded citations from a public case corpus
- Fine-grained permissions per case (share with assistant)
- Encryption at rest for uploads
- Voice commands ("new paragraph", "heading")

### P3
- AI skill marketplace with premium skills (contract review, notice drafting)
- Multi-region deployment
- Client portal for e-sign hand-off

## Next tasks
1. Testing agent pass on the full backend + frontend flows
2. Deploy walkthrough for the user (Docker → K8s)
3. Enable real Stripe once user provides live keys
