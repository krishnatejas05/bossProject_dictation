"""Backend API tests for Legal Dictation Assistant.

Tests cover:
- Health endpoint
- Demo Auth: /api/auth/login (lawyer, admin, invalid)
- Grammar cleanup: /api/grammar/cleanup (messy text, empty text)
"""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://legal-transcript-hub.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="session")
def client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# ---------- Health ----------
class TestHealth:
    def test_health_ok(self, client):
        r = client.get(f"{API}/health", timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert data.get("status") == "ok"
        assert "time" in data


# ---------- Auth ----------
class TestAuth:
    def test_login_lawyer_success(self, client):
        r = client.post(f"{API}/auth/login", json={"username": "lawyer", "password": "lawyer123"}, timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        assert "token" in data and isinstance(data["token"], str) and len(data["token"]) > 0
        assert data["username"] == "lawyer"
        assert data["display_name"] == "Advocate"

    def test_login_admin_success(self, client):
        r = client.post(f"{API}/auth/login", json={"username": "admin", "password": "admin123"}, timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["username"] == "admin"
        assert data["display_name"] == "Admin"
        assert data["token"].startswith("demo-")

    def test_login_wrong_password(self, client):
        r = client.post(f"{API}/auth/login", json={"username": "lawyer", "password": "wrong"}, timeout=15)
        assert r.status_code == 401
        data = r.json()
        assert "detail" in data
        assert "Invalid" in data["detail"]

    def test_login_unknown_user(self, client):
        r = client.post(f"{API}/auth/login", json={"username": "ghost", "password": "x"}, timeout=15)
        assert r.status_code == 401

    def test_login_case_insensitive_username(self, client):
        # Server lowercases username
        r = client.post(f"{API}/auth/login", json={"username": "LAWYER", "password": "lawyer123"}, timeout=15)
        assert r.status_code == 200
        assert r.json()["username"] == "lawyer"


# ---------- Grammar cleanup ----------
class TestGrammarCleanup:
    def test_cleanup_messy_english(self, client):
        messy = (
            "the  petitioner   filed   a suit under section 138 of the negotiable instruments act .. "
            "the accused   was  present in court on 15/01/2024 . um the  cheque was for rs. 5,00,000 ."
        )
        r = client.post(f"{API}/grammar/cleanup", json={"text": messy, "language": "en-IN"}, timeout=90)
        assert r.status_code == 200, r.text
        data = r.json()
        assert "original" in data and "cleaned" in data
        assert data["original"] == messy
        cleaned = data["cleaned"]
        assert isinstance(cleaned, str) and len(cleaned) > 0
        # Should preserve key legal artifacts
        assert "138" in cleaned
        # Should be different from original (some cleanup happened)
        assert cleaned != messy

    def test_cleanup_empty_text(self, client):
        r = client.post(f"{API}/grammar/cleanup", json={"text": "", "language": "en-IN"}, timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert data["original"] == ""
        assert data["cleaned"] == ""

    def test_cleanup_whitespace_only(self, client):
        r = client.post(f"{API}/grammar/cleanup", json={"text": "   \n  ", "language": "en-IN"}, timeout=15)
        assert r.status_code == 200
        data = r.json()
        # Server short-circuits and returns as-is
        assert data["cleaned"].strip() == ""

    def test_cleanup_default_language(self, client):
        # language field is optional
        r = client.post(f"{API}/grammar/cleanup", json={"text": "hello world."}, timeout=60)
        assert r.status_code == 200
        assert "cleaned" in r.json()
