"""
Nocturne backend integration tests.

Covers:
- Health / root
- Auth: register / login / me / logout / auth guard
- Music library: notes, scales, chords, progressions (with transposition)
- Favorites: create, list, delete (create->GET verification)
- AI: /api/ai/generate-progression (Claude Sonnet 4.6 via Emergent LLM)
"""
import os
import time
import uuid
import requests
import pytest

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://freestyle-keys.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@nocturne.app"
ADMIN_PASSWORD = "admin123"


# ---------- Fixtures ----------
@pytest.fixture(scope="session")
def anon_session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def admin_session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=15)
    if r.status_code != 200:
        pytest.skip(f"Admin login failed ({r.status_code}) - cannot run auth-gated tests: {r.text}")
    return s


@pytest.fixture(scope="session")
def new_user_session():
    """Register a fresh throwaway user for the test session."""
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    email = f"test.nocturne.{int(time.time())}.{uuid.uuid4().hex[:6]}@example.com"
    password = "sup3rSecret!"
    r = s.post(f"{API}/auth/register", json={"email": email, "password": password, "name": "Nocturne Tester"}, timeout=15)
    if r.status_code != 200:
        pytest.skip(f"Register failed ({r.status_code}): {r.text}")
    s.email = email  # type: ignore[attr-defined]
    s.password = password  # type: ignore[attr-defined]
    return s


# ---------- Health ----------
class TestHealth:
    def test_root(self, anon_session):
        r = anon_session.get(f"{API}/", timeout=10)
        assert r.status_code == 200
        assert "message" in r.json()


# ---------- Auth ----------
class TestAuth:
    def test_register_new_user_sets_cookies_and_returns_user(self, anon_session):
        email = f"test.nocturne.{int(time.time())}.{uuid.uuid4().hex[:6]}@example.com"
        r = anon_session.post(f"{API}/auth/register", json={"email": email, "password": "abc123", "name": "T"}, timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["email"] == email
        assert data["name"] == "T"
        assert "user_id" in data
        # httpOnly cookies present
        assert "access_token" in r.cookies or "access_token" in anon_session.cookies
        # Cleanup local session cookies
        anon_session.cookies.clear()

    def test_register_duplicate_rejected(self, anon_session):
        r = anon_session.post(f"{API}/auth/register", json={"email": ADMIN_EMAIL, "password": "abc123"}, timeout=15)
        assert r.status_code == 400

    def test_register_short_password_rejected(self, anon_session):
        r = anon_session.post(f"{API}/auth/register", json={"email": f"x{uuid.uuid4().hex[:6]}@example.com", "password": "12"}, timeout=15)
        assert r.status_code == 422

    def test_login_success_admin(self):
        s = requests.Session()
        r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["email"] == ADMIN_EMAIL
        assert "user_id" in data
        # Cookies were set (session obj holds them)
        assert s.cookies.get("access_token") is not None
        assert s.cookies.get("refresh_token") is not None

    def test_login_wrong_password(self, anon_session):
        r = anon_session.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": "wrongpass"}, timeout=15)
        assert r.status_code == 401

    def test_login_unknown_email(self, anon_session):
        r = anon_session.post(f"{API}/auth/login", json={"email": "nobody@nowhere.com", "password": "whatever"}, timeout=15)
        assert r.status_code == 401

    def test_me_authenticated(self, admin_session):
        r = admin_session.get(f"{API}/auth/me", timeout=10)
        assert r.status_code == 200
        assert r.json()["email"] == ADMIN_EMAIL

    def test_me_unauthenticated(self, anon_session):
        # Use a fresh session so no cookies leak
        s = requests.Session()
        r = s.get(f"{API}/auth/me", timeout=10)
        assert r.status_code == 401

    def test_logout_clears_session(self):
        s = requests.Session()
        r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=15)
        assert r.status_code == 200
        assert s.cookies.get("access_token") is not None
        r2 = s.post(f"{API}/auth/logout", timeout=10)
        assert r2.status_code == 200
        # After logout, /auth/me should be 401 on same session
        r3 = s.get(f"{API}/auth/me", timeout=10)
        assert r3.status_code == 401

    def test_google_session_invalid_id(self, anon_session):
        r = anon_session.post(f"{API}/auth/google/session", json={"session_id": "not-a-real-id"}, timeout=15)
        assert r.status_code in (400, 401)


# ---------- Music library ----------
class TestMusic:
    def test_notes(self, anon_session):
        r = anon_session.get(f"{API}/music/notes", timeout=10)
        assert r.status_code == 200
        notes = r.json()["notes"]
        assert len(notes) == 12
        assert notes[0] == "C"

    def test_scales_default_root(self, anon_session):
        r = anon_session.get(f"{API}/music/scales", timeout=10)
        assert r.status_code == 200
        body = r.json()
        assert body["root"] == "C"
        assert len(body["scales"]) == 15
        # Major C -> C D E F G A B
        major = next(s for s in body["scales"] if s["id"] == "major")
        assert major["notes"] == ["C", "D", "E", "F", "G", "A", "B"]

    def test_scales_transposed_D(self, anon_session):
        r = anon_session.get(f"{API}/music/scales?root=D", timeout=10)
        assert r.status_code == 200
        body = r.json()
        assert body["root"] == "D"
        assert len(body["scales"]) == 15
        major = next(s for s in body["scales"] if s["id"] == "major")
        assert major["notes"] == ["D", "E", "F#", "G", "A", "B", "C#"]

    def test_chords_default(self, anon_session):
        r = anon_session.get(f"{API}/music/chords", timeout=10)
        assert r.status_code == 200
        body = r.json()
        assert body["root"] == "C"
        assert len(body["chords"]) == 16
        major_triad = next(c for c in body["chords"] if c["id"] == "maj")
        assert major_triad["notes"] == ["C", "E", "G"]

    def test_chords_transposed_F(self, anon_session):
        r = anon_session.get(f"{API}/music/chords?root=F", timeout=10)
        assert r.status_code == 200
        body = r.json()
        assert body["root"] == "F"
        assert len(body["chords"]) == 16
        major_triad = next(c for c in body["chords"] if c["id"] == "maj")
        assert major_triad["notes"] == ["F", "A", "C"]

    def test_progressions(self, anon_session):
        r = anon_session.get(f"{API}/music/progressions", timeout=10)
        assert r.status_code == 200
        progs = r.json()["progressions"]
        assert len(progs) == 10
        # each should have roman-like fields
        for p in progs:
            assert "name" in p or "id" in p


# ---------- Favorites ----------
class TestFavorites:
    def test_favorites_requires_auth(self, anon_session):
        s = requests.Session()
        r = s.get(f"{API}/favorites", timeout=10)
        assert r.status_code == 401
        r2 = s.post(f"{API}/favorites", json={"name": "x", "key": "C", "chords": []}, timeout=10)
        assert r2.status_code == 401

    def test_create_list_delete_favorite(self, admin_session):
        payload = {
            "name": "TEST_Rainy Evening",
            "mood": "rainy nostalgic",
            "key": "A minor",
            "chords": [
                {"roman": "i", "chord_name": "Am", "notes": ["A", "C", "E"],
                 "freestyle_notes": ["A", "B", "C", "D", "E", "F", "G"], "description": "home"},
            ],
            "overall_tips": "play softly",
        }
        r = admin_session.post(f"{API}/favorites", json=payload, timeout=15)
        assert r.status_code == 200, r.text
        created = r.json()
        assert created["name"] == payload["name"]
        assert created["key"] == "A minor"
        assert created["id"].startswith("fav_")
        fav_id = created["id"]

        # GET verifies persistence
        r2 = admin_session.get(f"{API}/favorites", timeout=10)
        assert r2.status_code == 200
        items = r2.json()["items"]
        assert any(i["id"] == fav_id for i in items)

        # DELETE
        r3 = admin_session.delete(f"{API}/favorites/{fav_id}", timeout=10)
        assert r3.status_code == 200

        # confirm removal
        r4 = admin_session.get(f"{API}/favorites", timeout=10)
        assert all(i["id"] != fav_id for i in r4.json()["items"])

        # delete again -> 404
        r5 = admin_session.delete(f"{API}/favorites/{fav_id}", timeout=10)
        assert r5.status_code == 404


# ---------- AI ----------
class TestAI:
    def test_ai_requires_auth(self, anon_session):
        s = requests.Session()
        r = s.post(f"{API}/ai/generate-progression", json={"mood": "sad"}, timeout=15)
        assert r.status_code == 401

    def test_ai_generate_progression(self, admin_session):
        r = admin_session.post(
            f"{API}/ai/generate-progression",
            json={"mood": "a rainy gothic cathedral at midnight, candlelight, longing", "length": 4},
            timeout=90,  # AI can take 15-30s+
        )
        assert r.status_code == 200, r.text
        data = r.json()
        for k in ("key", "tempo_bpm", "mood_analysis", "progression", "overall_tips"):
            assert k in data, f"missing key {k}: {data}"
        assert isinstance(data["progression"], list)
        assert len(data["progression"]) >= 1
        first = data["progression"][0]
        for k in ("roman", "chord_name", "notes", "freestyle_notes", "description"):
            assert k in first, f"missing chord key {k}: {first}"
        assert isinstance(first["notes"], list) and len(first["notes"]) >= 2
        assert isinstance(first["freestyle_notes"], list) and len(first["freestyle_notes"]) >= 3
        # Only sharps allowed per system prompt
        for n in first["notes"] + first["freestyle_notes"]:
            assert "b" not in n[1:], f"flat detected: {n}"
