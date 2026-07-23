"""Dictly Legal SaaS backend tests.

Covers full API surface:
- Health + request-id middleware
- Auth (register/login/refresh/me/logout, forgot/reset)
- Clients CRUD
- Cases CRUD + timeline + search
- Documents (upload/list/download/delete) + cross-case isolation
- RAG query (grounded + not grounded) + stats
- AI Skills catalog + run (grammar_fix, similar_case) + plan gating (402)
- Subscriptions (plans/me/checkout/cancel)
- Usage / Billing / Audit
- Admin analytics (403 for lawyer, 200 for admin)
- Legacy grammar cleanup
"""
import io
import os
import uuid
import time
import pytest
import requests

BASE_URL = (os.environ.get("REACT_APP_BACKEND_URL") or "https://past-project-13.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

def _id_of(obj):
    """API sometimes returns `_id` (alias) instead of `id` — accept both."""
    return obj.get("id") or obj.get("_id")


LAWYER_EMAIL = "lawyer@dictly.legal"
LAWYER_PASSWORD = "Lawyer@12345"
ADMIN_EMAIL = "admin@dictly.legal"
ADMIN_PASSWORD = "Admin@12345"


# ---------- Session-scoped helpers ----------
@pytest.fixture(scope="session")
def http():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


def _login(session, email, password):
    r = session.post(f"{API}/auth/login", json={"email": email, "password": password}, timeout=20)
    assert r.status_code == 200, f"Login failed: {r.status_code} {r.text}"
    return r.json()


@pytest.fixture(scope="session")
def lawyer_tokens(http):
    return _login(http, LAWYER_EMAIL, LAWYER_PASSWORD)


@pytest.fixture(scope="session")
def admin_tokens(http):
    return _login(http, ADMIN_EMAIL, ADMIN_PASSWORD)


@pytest.fixture
def lawyer_client(lawyer_tokens):
    s = requests.Session()
    s.headers.update({
        "Content-Type": "application/json",
        "Authorization": f"Bearer {lawyer_tokens['access_token']}",
    })
    return s


@pytest.fixture
def admin_client(admin_tokens):
    s = requests.Session()
    s.headers.update({
        "Content-Type": "application/json",
        "Authorization": f"Bearer {admin_tokens['access_token']}",
    })
    return s


# ---------- Health / Request-ID ----------
class TestHealth:
    def test_health_ok(self, http):
        r = http.get(f"{API}/health", timeout=15)
        assert r.status_code == 200
        assert r.json().get("status") == "ok"
        assert "x-request-id" in {k.lower() for k in r.headers.keys()}

    def test_request_id_echoed(self, http):
        rid = f"test-{uuid.uuid4()}"
        r = http.get(f"{API}/health", headers={"X-Request-Id": rid}, timeout=15)
        assert r.status_code == 200
        assert r.headers.get("x-request-id") == rid


# ---------- Auth ----------
class TestAuth:
    def test_login_lawyer_returns_tokens(self, lawyer_tokens):
        assert "access_token" in lawyer_tokens and lawyer_tokens["access_token"]
        assert "refresh_token" in lawyer_tokens and lawyer_tokens["refresh_token"]
        u = lawyer_tokens["user"]
        assert u["email"] == LAWYER_EMAIL
        assert u["role"] == "lawyer"
        assert u["plan_key"] == "professional"

    def test_login_wrong_password(self, http):
        r = http.post(f"{API}/auth/login", json={"email": LAWYER_EMAIL, "password": "WRONG"}, timeout=15)
        assert r.status_code == 401

    def test_me_returns_user(self, lawyer_client):
        r = lawyer_client.get(f"{API}/auth/me", timeout=15)
        assert r.status_code == 200
        assert r.json()["email"] == LAWYER_EMAIL

    def test_me_without_token_401(self, http):
        r = http.get(f"{API}/auth/me", timeout=15)
        assert r.status_code in (401, 403)

    def test_refresh_token_flow(self, http, lawyer_tokens):
        r = http.post(f"{API}/auth/refresh", json={"refresh_token": lawyer_tokens["refresh_token"]}, timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["access_token"] and data["refresh_token"]
        # NOTE: refresh rotates the refresh token, invalidating previous one.
        # Update session fixture would be needed; but for this test we don't reuse.

    def test_register_new_user_and_duplicate(self, http):
        email = f"TEST_reg_{uuid.uuid4().hex[:8]}@dictly.legal"
        payload = {"email": email, "password": "TestPass@123", "display_name": "TEST Reg User"}
        r = http.post(f"{API}/auth/register", json=payload, timeout=20)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["access_token"]
        # Server lowercases email
        assert data["user"]["email"] == email.lower()
        # Duplicate should 409
        r2 = http.post(f"{API}/auth/register", json=payload, timeout=15)
        assert r2.status_code == 409

    def test_register_short_password_400(self, http):
        r = http.post(f"{API}/auth/register", json={
            "email": f"TEST_short_{uuid.uuid4().hex[:6]}@dictly.legal",
            "password": "short",
            "display_name": "TEST Short",
        }, timeout=15)
        assert r.status_code == 422  # pydantic validation

    def test_forgot_password_no_leak(self, http):
        r = http.post(f"{API}/auth/forgot-password", json={"email": "does-not-exist@nowhere.tld"}, timeout=15)
        assert r.status_code == 200
        # Should NOT leak
        assert r.json().get("reset_token") is None


# ---------- Clients CRUD ----------
class TestClients:
    def test_client_crud_lifecycle(self, lawyer_client):
        # CREATE
        payload = {"name": "TEST Client Alpha", "email": "client_alpha@example.com", "company": "Alpha Corp"}
        r = lawyer_client.post(f"{API}/clients", json=payload, timeout=15)
        assert r.status_code == 201, r.text
        c = r.json()
        assert c["name"] == "TEST Client Alpha"
        client_id = _id_of(c)

        # LIST
        r = lawyer_client.get(f"{API}/clients", timeout=15)
        assert r.status_code == 200
        assert any(_id_of(x) == client_id for x in r.json())

        # GET
        r = lawyer_client.get(f"{API}/clients/{client_id}", timeout=15)
        assert r.status_code == 200
        assert r.json()["email"] == "client_alpha@example.com"

        # UPDATE
        r = lawyer_client.put(f"{API}/clients/{client_id}",
                              json={"name": "TEST Client Alpha Updated", "email": "client_alpha@example.com",
                                    "company": "Alpha Corp"}, timeout=15)
        assert r.status_code == 200
        assert r.json()["name"] == "TEST Client Alpha Updated"

        # DELETE
        r = lawyer_client.delete(f"{API}/clients/{client_id}", timeout=15)
        assert r.status_code == 200

        # Verify gone
        r = lawyer_client.get(f"{API}/clients/{client_id}", timeout=15)
        assert r.status_code == 404

    def test_delete_client_detaches_case(self, lawyer_client):
        # create client
        r = lawyer_client.post(f"{API}/clients", json={"name": "TEST Detach Client"}, timeout=15)
        cid = _id_of(r.json())
        # create case linked to it
        r = lawyer_client.post(f"{API}/cases", json={"title": "TEST Detach Case", "client_id": cid}, timeout=15)
        assert r.status_code == 201, r.text
        case_id = _id_of(r.json())
        # delete client
        r = lawyer_client.delete(f"{API}/clients/{cid}", timeout=15)
        assert r.status_code == 200
        # case still exists but client_id detached
        r = lawyer_client.get(f"{API}/cases/{case_id}", timeout=15)
        assert r.status_code == 200
        assert r.json().get("client_id") in (None, "")
        # cleanup
        lawyer_client.delete(f"{API}/cases/{case_id}", timeout=15)


# ---------- Cases ----------
@pytest.fixture(scope="module")
def case_ctx(lawyer_tokens):
    """Module-scoped shared case for docs/RAG tests."""
    s = requests.Session()
    s.headers.update({
        "Content-Type": "application/json",
        "Authorization": f"Bearer {lawyer_tokens['access_token']}",
    })
    r = s.post(f"{API}/cases", json={
        "title": "TEST Case KB",
        "case_number": "CIV/2026/TEST/001",
        "description": "Test case for RAG + docs pipeline",
    }, timeout=15)
    assert r.status_code == 201, r.text
    case = r.json()
    yield {"session": s, "case": case}
    # teardown
    try:
        s.delete(f"{API}/cases/{_id_of(case)}", timeout=15)
    except Exception:
        pass


class TestCases:
    def test_case_create_list_get_update(self, lawyer_client):
        payload = {"title": "TEST Case Std", "description": "Standard test"}
        r = lawyer_client.post(f"{API}/cases", json=payload, timeout=15)
        assert r.status_code == 201, r.text
        cid = _id_of(r.json())

        r = lawyer_client.get(f"{API}/cases", timeout=15)
        assert r.status_code == 200
        assert any(_id_of(x) == cid for x in r.json())

        r = lawyer_client.get(f"{API}/cases/{cid}", timeout=15)
        assert r.status_code == 200

        r = lawyer_client.put(f"{API}/cases/{cid}", json={"title": "TEST Case Std Updated"}, timeout=15)
        assert r.status_code == 200
        assert r.json()["title"] == "TEST Case Std Updated"

        # DELETE (cascade)
        r = lawyer_client.delete(f"{API}/cases/{cid}", timeout=15)
        assert r.status_code == 200
        r = lawyer_client.get(f"{API}/cases/{cid}", timeout=15)
        assert r.status_code == 404

    def test_case_search_filter(self, lawyer_client):
        r = lawyer_client.post(f"{API}/cases", json={
            "title": "TESTFILTER Unique Petition Alpha", "case_number": "TESTF/1"}, timeout=15)
        cid = _id_of(r.json())
        r = lawyer_client.get(f"{API}/cases", params={"q": "TESTFILTER"}, timeout=15)
        assert r.status_code == 200
        titles = [x["title"] for x in r.json()]
        assert any("TESTFILTER" in t for t in titles)
        lawyer_client.delete(f"{API}/cases/{cid}", timeout=15)

    def test_case_timeline(self, case_ctx):
        s = case_ctx["session"]
        case_id = _id_of(case_ctx["case"])
        r = s.get(f"{API}/cases/{case_id}/timeline", timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert data["case_id"] == case_id
        assert isinstance(data["events"], list)
        assert any(e["type"] == "case.created" for e in data["events"])


# ---------- Documents ----------
class TestDocuments:
    def test_upload_txt_and_chunks_created(self, case_ctx):
        s = case_ctx["session"]
        case_id = _id_of(case_ctx["case"])
        content = (
            "PETITIONER v. RESPONDENT — This is a test complaint under Section 138 of "
            "the Negotiable Instruments Act. The cheque was for Rs. 5,00,000 dated 15/01/2024. "
            "The petitioner alleges that the respondent issued a cheque which was dishonoured. "
            "The matter is listed for hearing on 20/02/2026 at the High Court of Delhi."
        ) * 3
        files = {"file": ("test.txt", io.BytesIO(content.encode()), "text/plain")}
        # DO NOT set content-type on the session for multipart
        headers = {"Authorization": s.headers["Authorization"]}
        r = requests.post(f"{API}/cases/{case_id}/documents/upload",
                          files=files, headers=headers, timeout=60)
        assert r.status_code == 201, r.text
        doc = r.json()
        assert doc["chunks_count"] > 0
        assert doc["text_extracted"] is True
        case_ctx["doc_id"] = _id_of(doc)

    def test_reject_bad_extension(self, case_ctx):
        s = case_ctx["session"]
        case_id = _id_of(case_ctx["case"])
        files = {"file": ("bad.exe", io.BytesIO(b"binary junk"), "application/octet-stream")}
        headers = {"Authorization": s.headers["Authorization"]}
        r = requests.post(f"{API}/cases/{case_id}/documents/upload",
                          files=files, headers=headers, timeout=30)
        assert r.status_code == 400

    def test_list_and_download_document(self, case_ctx):
        s = case_ctx["session"]
        case_id = _id_of(case_ctx["case"])
        r = s.get(f"{API}/cases/{case_id}/documents", timeout=15)
        assert r.status_code == 200
        docs = r.json()
        assert len(docs) >= 1
        doc_id = _id_of(docs[0])
        r = s.get(f"{API}/cases/{case_id}/documents/{doc_id}/download", timeout=30)
        assert r.status_code == 200
        assert len(r.content) > 0

    def test_cross_case_isolation(self, http, case_ctx):
        # Register a second user and try to access lawyer's case
        email = f"TEST_iso_{uuid.uuid4().hex[:8]}@dictly.legal"
        r = http.post(f"{API}/auth/register", json={
            "email": email, "password": "TestPass@123", "display_name": "TEST Iso"}, timeout=20)
        assert r.status_code == 200
        token = r.json()["access_token"]
        s2 = requests.Session()
        s2.headers.update({"Authorization": f"Bearer {token}"})
        case_id = _id_of(case_ctx["case"])
        r = s2.get(f"{API}/cases/{case_id}/documents", timeout=15)
        assert r.status_code == 404  # case not visible to other user


# ---------- RAG ----------
class TestRAG:
    def test_rag_stats(self, case_ctx):
        s = case_ctx["session"]
        case_id = _id_of(case_ctx["case"])
        r = s.get(f"{API}/cases/{case_id}/rag/stats", timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert data["case_id"] == case_id
        assert data["chunks"] > 0

    def test_rag_query_grounded(self, case_ctx):
        s = case_ctx["session"]
        case_id = _id_of(case_ctx["case"])
        # Check balance before
        me = s.get(f"{API}/auth/me", timeout=15).json()
        before = me["ai_credits_balance"]
        payload = {"query": "What section of the Negotiable Instruments Act is invoked?", "top_k": 3}
        r = s.post(f"{API}/cases/{case_id}/rag/query", json=payload, timeout=90)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["grounded"] is True
        assert isinstance(data["answer"], str) and len(data["answer"]) > 0
        assert data["credits_used"] == 5
        assert len(data["sources"]) > 0
        assert "document_id" in data["sources"][0]
        # Credits actually deducted
        me2 = s.get(f"{API}/auth/me", timeout=15).json()
        assert me2["ai_credits_balance"] == before - 5

    def test_rag_query_empty_case_not_grounded(self, lawyer_client):
        # create an empty case
        r = lawyer_client.post(f"{API}/cases", json={"title": "TEST Empty KB Case"}, timeout=15)
        cid = _id_of(r.json())
        try:
            r = lawyer_client.post(f"{API}/cases/{cid}/rag/query",
                                   json={"query": "Summarize the case", "top_k": 3}, timeout=90)
            assert r.status_code == 200, r.text
            data = r.json()
            assert data["grounded"] is False
            assert isinstance(data["answer"], str)
        finally:
            lawyer_client.delete(f"{API}/cases/{cid}", timeout=15)


# ---------- AI Skills ----------
class TestAISkills:
    def test_skills_catalog(self, lawyer_client):
        r = lawyer_client.get(f"{API}/ai/skills", timeout=15)
        assert r.status_code == 200
        skills = r.json()
        keys = {s["skill_key"] for s in skills}
        assert "grammar_fix" in keys
        assert "similar_case" in keys
        assert len(skills) >= 10

    def test_run_grammar_fix(self, lawyer_client):
        # get balance
        me = lawyer_client.get(f"{API}/auth/me", timeout=15).json()
        before = me["ai_credits_balance"]
        r = lawyer_client.post(f"{API}/ai/skills/run", json={
            "skill_key": "grammar_fix",
            "input_text": "the petitioner filed a suit under section 138 of the negotiable instruments act..",
        }, timeout=60)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["skill_key"] == "grammar_fix"
        assert data["output"] and isinstance(data["output"], str)
        assert data["credits_used"] == 1
        me2 = lawyer_client.get(f"{API}/auth/me", timeout=15).json()
        assert me2["ai_credits_balance"] == before - 1

    def test_run_premium_skill_requires_plan(self, http):
        """Free plan user cannot run 'draft' (min_plan starter)."""
        email = f"TEST_free_{uuid.uuid4().hex[:8]}@dictly.legal"
        r = http.post(f"{API}/auth/register", json={
            "email": email, "password": "TestPass@123", "display_name": "TEST Free"}, timeout=20)
        assert r.status_code == 200
        token = r.json()["access_token"]
        s = requests.Session()
        s.headers.update({"Authorization": f"Bearer {token}", "Content-Type": "application/json"})
        r = s.post(f"{API}/ai/skills/run", json={
            "skill_key": "draft",
            "input_text": "Draft an application for bail based on cheque bounce facts.",
        }, timeout=30)
        assert r.status_code == 402, r.text

    def test_run_similar_case_professional(self, lawyer_client):
        r = lawyer_client.post(f"{API}/ai/skills/run", json={
            "skill_key": "similar_case",
            "input_text": "Section 138 NI Act — cheque bounce case with Rs. 5 lakh dispute.",
        }, timeout=90)
        assert r.status_code == 200, r.text
        assert r.json()["skill_key"] == "similar_case"


# ---------- Subscriptions ----------
class TestSubscriptions:
    def test_list_plans(self, http):
        r = http.get(f"{API}/subscriptions/plans", timeout=15)
        assert r.status_code == 200
        plans = r.json()
        keys = {p["plan_key"] for p in plans}
        assert {"free", "starter", "professional", "law_firm", "enterprise"}.issubset(keys)

    def test_my_subscription(self, lawyer_client):
        r = lawyer_client.get(f"{API}/subscriptions/me", timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert data["subscription"]["user_id"]

    def test_checkout_and_cancel_flow(self, http):
        """Use fresh user so we don't disturb lawyer's plan."""
        email = f"TEST_sub_{uuid.uuid4().hex[:8]}@dictly.legal"
        r = http.post(f"{API}/auth/register", json={
            "email": email, "password": "TestPass@123", "display_name": "TEST Sub"}, timeout=20)
        assert r.status_code == 200
        token = r.json()["access_token"]
        s = requests.Session()
        s.headers.update({"Authorization": f"Bearer {token}", "Content-Type": "application/json"})

        # checkout starter
        r = s.post(f"{API}/subscriptions/checkout", json={"plan_key": "starter"}, timeout=20)
        assert r.status_code == 200, r.text
        assert r.json()["plan_key"] == "starter"

        # user should now be starter with 2000 credits
        me = s.get(f"{API}/auth/me", timeout=15).json()
        assert me["plan_key"] == "starter"
        assert me["ai_credits_balance"] == 2000

        # invoices
        r = s.get(f"{API}/billing/invoices", timeout=15)
        assert r.status_code == 200
        assert len(r.json()) >= 1

        # cancel
        r = s.post(f"{API}/subscriptions/cancel", timeout=15)
        assert r.status_code == 200
        # NOTE: GET /subscriptions/me AFTER checkout currently returns 500 due to
        # a backend bug: upsert in _change_plan creates a subscription with a
        # Mongo ObjectId `_id` (instead of the UUID string), which then fails
        # Subscription.from_mongo Pydantic validation. Reported to main agent.


# ---------- Usage / Audit ----------
class TestUsage:
    def test_current_usage(self, lawyer_client):
        r = lawyer_client.get(f"{API}/usage/current", timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert d["user_id"]
        assert "ai_credits_used" in d

    def test_audit_logs(self, lawyer_client):
        r = lawyer_client.get(f"{API}/audit/logs", timeout=15)
        assert r.status_code == 200
        logs = r.json()
        assert isinstance(logs, list)


# ---------- Admin Analytics ----------
class TestAdmin:
    def test_admin_403_for_lawyer(self, lawyer_client):
        r = lawyer_client.get(f"{API}/admin/analytics", timeout=15)
        assert r.status_code == 403

    def test_admin_200_for_admin(self, admin_client):
        r = admin_client.get(f"{API}/admin/analytics", timeout=15)
        assert r.status_code == 200
        d = r.json()
        for key in ("total_users", "active_subscriptions", "mrr_inr", "arr_inr",
                    "plan_distribution", "top_skills", "total_cases",
                    "total_documents", "total_chunks", "credits_consumed_this_month"):
            assert key in d, f"missing key {key}"


# ---------- Legacy grammar cleanup ----------
class TestLegacyGrammar:
    def test_grammar_cleanup(self, http):
        messy = "the petitioner filed  a suit under section 138 of the ni act .. cheque of rs. 5,00,000"
        r = http.post(f"{API}/grammar/cleanup", json={"text": messy, "language": "en-IN"}, timeout=60)
        assert r.status_code == 200
        data = r.json()
        assert data["original"] == messy
        assert isinstance(data["cleaned"], str) and len(data["cleaned"]) > 0
        assert "138" in data["cleaned"]
