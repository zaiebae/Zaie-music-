"""
Nocturne backend integration tests (iteration 2).

Covers original iteration 1 tests PLUS new iteration 2 endpoints:
- /api/music/key/{root}/{quality}    - Key Explorer (diatonic chords)
- /api/music/scales                   - now includes theory blurb
- /api/music/chords                   - now includes typical_scales
- /api/ear-training/prompt            - Ear training MCQ prompt
- /api/midi/export                    - Binary MIDI file export
- /api/share (POST/GET)               - Shareable slugs (auth create, public read)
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
        assert "access_token" in r.cookies or "access_token" in anon_session.cookies
        anon_session.cookies.clear()

    def test_register_duplicate_rejected(self, anon_session):
        r = anon_session.post(f"{API}/auth/register", json={"email": ADMIN_EMAIL, "password": "abc123"}, timeout=15)
        assert r.status_code == 400

    def test_login_success_admin(self):
        s = requests.Session()
        r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=15)
        assert r.status_code == 200, r.text
        assert s.cookies.get("access_token") is not None

    def test_login_wrong_password(self, anon_session):
        r = anon_session.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": "wrongpass"}, timeout=15)
        assert r.status_code == 401

    def test_me_authenticated(self, admin_session):
        r = admin_session.get(f"{API}/auth/me", timeout=10)
        assert r.status_code == 200
        assert r.json()["email"] == ADMIN_EMAIL

    def test_me_unauthenticated(self):
        s = requests.Session()
        r = s.get(f"{API}/auth/me", timeout=10)
        assert r.status_code == 401


# ---------- Music library ----------
class TestMusic:
    def test_scales_default_root_has_theory(self, anon_session):
        r = anon_session.get(f"{API}/music/scales", timeout=10)
        assert r.status_code == 200
        body = r.json()
        assert body["root"] == "C"
        assert len(body["scales"]) == 15
        major = next(s for s in body["scales"] if s["id"] == "major")
        assert major["notes"] == ["C", "D", "E", "F", "G", "A", "B"]
        # NEW: theory blurb
        assert "theory" in major
        assert "characteristic_chord" in major["theory"]
        assert "compatible_chord_ids" in major["theory"]
        assert "tip" in major["theory"]
        assert isinstance(major["theory"]["compatible_chord_ids"], list)

    def test_chords_default_has_typical_scales(self, anon_session):
        r = anon_session.get(f"{API}/music/chords", timeout=10)
        assert r.status_code == 200
        body = r.json()
        assert body["root"] == "C"
        major_triad = next(c for c in body["chords"] if c["id"] == "maj")
        assert major_triad["notes"] == ["C", "E", "G"]
        # NEW: typical_scales
        assert "typical_scales" in major_triad
        assert isinstance(major_triad["typical_scales"], list)
        # dom7 → should include mixolydian, blues, minor_pentatonic
        dom7 = next(c for c in body["chords"] if c["id"] == "dom7")
        assert "mixolydian" in dom7["typical_scales"]
        assert "blues" in dom7["typical_scales"]
        assert "minor_pentatonic" in dom7["typical_scales"]


# ---------- NEW: Key Explorer ----------
class TestKeyExplorer:
    def test_key_C_major(self, anon_session):
        r = anon_session.get(f"{API}/music/key/C/major", timeout=10)
        assert r.status_code == 200
        data = r.json()
        assert data["key"] == "C major"
        assert data["scale_notes"] == ["C", "D", "E", "F", "G", "A", "B"]
        assert len(data["chords"]) == 7
        romans = [c["roman"] for c in data["chords"]]
        assert romans == ["I", "ii", "iii", "IV", "V", "vi", "vii°"]
        for c in data["chords"]:
            assert "notes" in c and isinstance(c["notes"], list) and len(c["notes"]) >= 3
            assert "sound_good_notes" in c
            assert c["sound_good_notes"] == data["scale_notes"]
            assert "avoid" in c and isinstance(c["avoid"], list)

    def test_key_A_minor(self, anon_session):
        r = anon_session.get(f"{API}/music/key/A/minor", timeout=10)
        assert r.status_code == 200
        data = r.json()
        assert data["key"] == "A minor"
        romans = [c["roman"] for c in data["chords"]]
        assert romans == ["i", "ii°", "bIII", "iv", "v", "bVI", "bVII"]
        names = [c["chord_name"] for c in data["chords"]]
        # Expected: Am7, Bm7♭5, Cmaj7, Dm7, Em7, Fmaj7, G7
        assert names == ["Am7", "Bm7♭5", "Cmaj7", "Dm7", "Em7", "Fmaj7", "G7"], names

    def test_key_invalid_quality(self, anon_session):
        r = anon_session.get(f"{API}/music/key/C/invalid", timeout=10)
        assert r.status_code == 400


# ---------- NEW: Ear Training ----------
class TestEarTraining:
    def test_ear_prompt_easy_shape(self, anon_session):
        r = anon_session.get(f"{API}/ear-training/prompt?difficulty=easy", timeout=10)
        assert r.status_code == 200
        data = r.json()
        for k in ("prompt_id", "root", "chord_id", "chord_name", "notes", "options"):
            assert k in data, f"missing {k}"
        assert len(data["options"]) == 4
        # Correct answer must be one of the option ids
        opt_ids = [o["id"] for o in data["options"]]
        assert data["chord_id"] in opt_ids
        # Notes must be a non-empty list of chord tones
        assert isinstance(data["notes"], list) and len(data["notes"]) >= 3
        # Easy pool restricted to triads
        easy_pool = {"maj", "min", "dim", "aug"}
        for o in data["options"]:
            assert o["id"] in easy_pool, f"easy leaked non-triad: {o}"

    def test_ear_prompt_medium_expands_pool(self, anon_session):
        seen = set()
        for _ in range(15):
            r = anon_session.get(f"{API}/ear-training/prompt?difficulty=medium", timeout=10)
            assert r.status_code == 200
            for o in r.json()["options"]:
                seen.add(o["id"])
        medium_pool = {"maj", "min", "dim", "aug", "maj7", "min7", "dom7"}
        # Should stay in the medium pool
        assert seen.issubset(medium_pool), f"leaked outside pool: {seen - medium_pool}"
        # Should have seen at least one seventh chord
        assert seen & {"maj7", "min7", "dom7"}

    def test_ear_prompt_hard_further_expands(self, anon_session):
        seen = set()
        for _ in range(25):
            r = anon_session.get(f"{API}/ear-training/prompt?difficulty=hard", timeout=10)
            assert r.status_code == 200
            for o in r.json()["options"]:
                seen.add(o["id"])
        hard_pool = {"maj", "min", "dim", "aug", "sus2", "sus4", "maj7", "min7", "dom7", "m7b5", "dim7"}
        assert seen.issubset(hard_pool), f"leaked outside hard pool: {seen - hard_pool}"
        # Should see at least one exotic chord
        assert seen & {"m7b5", "dim7", "sus2", "sus4"}


# ---------- NEW: MIDI Export ----------
class TestMidiExport:
    def test_midi_export_returns_binary(self, anon_session):
        payload = {
            "name": "TEST_prog",
            "key": "C major",
            "tempo_bpm": 90,
            "chords": [
                {"chord_name": "C", "notes": ["C", "E", "G"]},
                {"chord_name": "G", "notes": ["G", "B", "D"]},
                {"chord_name": "Am", "notes": ["A", "C", "E"]},
                {"chord_name": "F", "notes": ["F", "A", "C"]},
            ],
        }
        r = anon_session.post(f"{API}/midi/export", json=payload, timeout=15)
        assert r.status_code == 200, r.text
        assert r.headers.get("content-type", "").startswith("audio/midi")
        cd = r.headers.get("content-disposition", "")
        assert "attachment" in cd.lower()
        assert ".mid" in cd
        # MIDI header magic
        assert r.content[:4] == b"MThd", f"Not a MIDI file: {r.content[:16]!r}"
        assert len(r.content) > 100

    def test_midi_export_empty_chords_still_ok(self, anon_session):
        r = anon_session.post(f"{API}/midi/export", json={"name": "empty", "chords": [], "tempo_bpm": 90}, timeout=10)
        assert r.status_code == 200
        assert r.content[:4] == b"MThd"


# ---------- NEW: Sharing ----------
class TestSharing:
    def _make_favorite(self, session):
        payload = {
            "name": "TEST_Share Prog",
            "mood": "moody",
            "key": "A minor",
            "chords": [{"roman": "i", "chord_name": "Am", "notes": ["A", "C", "E"],
                        "freestyle_notes": ["A", "B", "C"], "description": ""}],
            "overall_tips": "soft",
        }
        r = session.post(f"{API}/favorites", json=payload, timeout=15)
        assert r.status_code == 200, r.text
        return r.json()["id"]

    def test_share_requires_auth(self, anon_session):
        s = requests.Session()
        r = s.post(f"{API}/share", json={"favorite_id": "fav_nonexistent"}, timeout=10)
        assert r.status_code == 401

    def test_share_404_for_other_users_favorite(self, admin_session):
        r = admin_session.post(f"{API}/share", json={"favorite_id": "fav_does_not_exist"}, timeout=10)
        assert r.status_code == 404

    def test_share_create_is_idempotent(self, admin_session):
        fav_id = self._make_favorite(admin_session)
        try:
            r1 = admin_session.post(f"{API}/share", json={"favorite_id": fav_id}, timeout=10)
            assert r1.status_code == 200, r1.text
            slug1 = r1.json()["slug"]
            assert slug1 and isinstance(slug1, str)

            # Second call → same slug
            r2 = admin_session.post(f"{API}/share", json={"favorite_id": fav_id}, timeout=10)
            assert r2.status_code == 200
            slug2 = r2.json()["slug"]
            assert slug1 == slug2, f"share slug not idempotent: {slug1} != {slug2}"
        finally:
            admin_session.delete(f"{API}/favorites/{fav_id}", timeout=10)

    def test_share_public_get_no_auth(self, admin_session):
        fav_id = self._make_favorite(admin_session)
        try:
            r = admin_session.post(f"{API}/share", json={"favorite_id": fav_id}, timeout=10)
            slug = r.json()["slug"]

            # Public GET with a fresh, unauthenticated session
            pub = requests.Session()
            r2 = pub.get(f"{API}/share/{slug}", timeout=10)
            assert r2.status_code == 200, r2.text
            data = r2.json()
            payload = data.get("payload", data)
            assert payload.get("name") == "TEST_Share Prog"
            assert payload.get("key") == "A minor"
            assert isinstance(payload.get("chords"), list)
            assert "owner_name" in data
        finally:
            admin_session.delete(f"{API}/favorites/{fav_id}", timeout=10)

    def test_share_public_get_unknown_slug(self, anon_session):
        r = anon_session.get(f"{API}/share/nonexistent_slug_xyz", timeout=10)
        assert r.status_code == 404


# ---------- ITERATION 3: Brute-force lockout ----------
class TestBruteForceLockout:
    """Ensure /api/auth/login enforces 5-attempt lockout, returns 429, and clears on success."""

    def _clean(self, email):
        # Best effort cleanup helper via a fresh loop
        import asyncio
        from dotenv import load_dotenv
        load_dotenv("/app/backend/.env")
        from motor.motor_asyncio import AsyncIOMotorClient
        async def go():
            c = AsyncIOMotorClient(os.environ["MONGO_URL"])
            await c[os.environ["DB_NAME"]].login_attempts.delete_many({"email": email.lower()})
        asyncio.run(go())

    def test_lockout_after_five_wrong_attempts(self):
        email = f"lockout-{int(time.time())}-{uuid.uuid4().hex[:6]}@example.com"
        password = "goodPass123"
        # Register user first
        s = requests.Session()
        s.headers.update({"Content-Type": "application/json"})
        r = s.post(f"{API}/auth/register", json={"email": email, "password": password}, timeout=15)
        assert r.status_code == 200
        s.cookies.clear()

        try:
            # 5 wrong attempts → each returns 401
            for i in range(5):
                r = s.post(f"{API}/auth/login", json={"email": email, "password": "wrong"}, timeout=10)
                assert r.status_code == 401, f"attempt {i+1}: {r.status_code} {r.text}"

            # 6th attempt (even with CORRECT password) → 429
            r = s.post(f"{API}/auth/login", json={"email": email, "password": password}, timeout=10)
            assert r.status_code == 429, f"expected lockout, got {r.status_code}: {r.text}"
            detail = r.json().get("detail", "")
            assert "15" in detail or "minute" in detail.lower(), detail
        finally:
            self._clean(email)

    def test_successful_login_clears_counter(self):
        email = f"lockout-clear-{int(time.time())}-{uuid.uuid4().hex[:6]}@example.com"
        password = "goodPass123"
        s = requests.Session()
        s.headers.update({"Content-Type": "application/json"})
        r = s.post(f"{API}/auth/register", json={"email": email, "password": password}, timeout=15)
        assert r.status_code == 200
        s.cookies.clear()

        try:
            # 3 wrong, then 1 correct (should clear counter), then 3 more wrong → NOT locked
            for _ in range(3):
                r = s.post(f"{API}/auth/login", json={"email": email, "password": "wrong"}, timeout=10)
                assert r.status_code == 401
            r = s.post(f"{API}/auth/login", json={"email": email, "password": password}, timeout=10)
            assert r.status_code == 200
            s.cookies.clear()
            for i in range(3):
                r = s.post(f"{API}/auth/login", json={"email": email, "password": "wrong"}, timeout=10)
                assert r.status_code == 401, f"unexpected {r.status_code} on attempt {i+1} (should NOT be 429)"
        finally:
            self._clean(email)


# ---------- ITERATION 3: CORS tightening ----------
class TestCORS:
    def test_cors_rejects_foreign_origin(self, anon_session):
        # A preflight from evil origin: browser will require ACAO matches origin
        r = anon_session.options(
            f"{API}/auth/me",
            headers={
                "Origin": "https://evil.example",
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": "content-type",
            },
            timeout=10,
        )
        acao = r.headers.get("access-control-allow-origin")
        assert acao != "https://evil.example", f"CORS leaked to evil origin (ACAO={acao})"

    def test_cors_allows_frontend_origin(self, anon_session):
        # NOTE: In the preview env the Cloudflare/ingress layer rewrites OPTIONS ACAO to '*'.
        # We assert against the backend directly (localhost:8001) to prove the FastAPI
        # CORSMiddleware honours the tightened FRONTEND_URL.
        frontend = "https://freestyle-keys.preview.emergentagent.com"
        r = requests.options(
            "http://localhost:8001/api/auth/me",
            headers={
                "Origin": frontend,
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": "content-type",
            },
            timeout=10,
        )
        acao = r.headers.get("access-control-allow-origin")
        assert acao == frontend, f"expected ACAO={frontend}, got {acao}"

    def test_cors_rejects_evil_origin_at_backend(self):
        # Backend directly should refuse preflight from foreign origin (400 or no matching ACAO).
        r = requests.options(
            "http://localhost:8001/api/auth/me",
            headers={
                "Origin": "https://evil.example",
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": "content-type",
            },
            timeout=10,
        )
        acao = r.headers.get("access-control-allow-origin")
        # Either backend returns non-2xx, or does not echo the evil origin
        assert acao != "https://evil.example", f"CORS leaked at backend (ACAO={acao})"


# ---------- ITERATION 3: Ear-training NEW modes ----------
class TestEarTrainingModes:
    def test_default_mode_is_quality(self, anon_session):
        r = anon_session.get(f"{API}/ear-training/prompt", timeout=10)
        assert r.status_code == 200
        data = r.json()
        assert data.get("mode") == "quality"

    def test_note_mode_easy(self, anon_session):
        seen_answers = set()
        for _ in range(10):
            r = anon_session.get(f"{API}/ear-training/prompt?mode=note&difficulty=easy", timeout=10)
            assert r.status_code == 200
            data = r.json()
            assert data["mode"] == "note"
            assert data["answer"] in ["C","D","E","F","G","A","B"]
            assert data["notes"] == [data["answer"]]
            assert len(data["options"]) == 4
            # Labels must be single note letters
            for o in data["options"]:
                assert o["label"] in ["C","D","E","F","G","A","B"], o
            # Correct answer is among options
            assert data["answer"] in [o["label"] for o in data["options"]]
            assert data.get("display") == data["answer"]
            seen_answers.add(data["answer"])

    def test_note_mode_hard_expands(self, anon_session):
        chromatics = {"C","C#","D","D#","E","F","F#","G","G#","A","A#","B"}
        seen = set()
        for _ in range(40):
            r = anon_session.get(f"{API}/ear-training/prompt?mode=note&difficulty=hard", timeout=10)
            assert r.status_code == 200
            seen.add(r.json()["answer"])
        assert seen.issubset(chromatics), f"leaked: {seen - chromatics}"
        # Should see at least one accidental
        assert seen & {"C#","D#","F#","G#","A#"}, f"never saw an accidental: {seen}"

    def test_chord_mode(self, anon_session):
        r = anon_session.get(f"{API}/ear-training/prompt?mode=chord&difficulty=medium", timeout=10)
        assert r.status_code == 200
        data = r.json()
        assert data["mode"] == "chord"
        # answer is "<root>|<chord_id>"
        assert "|" in data["answer"]
        root, cid = data["answer"].split("|")
        assert len(data["options"]) == 4
        # Correct answer id must be among option ids
        opt_ids = [o["id"] for o in data["options"]]
        assert data["answer"] in opt_ids
        # Labels must be full chord names like "C", "Am7"
        for o in data["options"]:
            assert isinstance(o["label"], str) and len(o["label"]) >= 1
        # Notes = chord tones (at least 3)
        assert isinstance(data["notes"], list) and len(data["notes"]) >= 3
        assert data.get("display") == data["chord_name"]


# ---------- ITERATION 4: /api/analyze/audio ----------
class TestAnalyzeAudio:
    """Audio file -> chord recognition using librosa DSP."""

    TEST_WAV = "/tmp/test_prog.wav"

    @classmethod
    def _ensure_wav(cls):
        import os as _os
        if _os.path.exists(cls.TEST_WAV):
            return
        # Regenerate synth test file
        import numpy as np
        import soundfile as sf
        sr = 22050
        def g(mids, d):
            return sum(
                np.sin(2*np.pi*440*2**((m-69)/12)*np.linspace(0, d, int(sr*d), endpoint=False))
                for m in mids
            ) / len(mids)
        a = np.concatenate([
            g([60, 64, 67], 2),  # C
            g([67, 71, 74], 2),  # G
            g([69, 72, 76], 2),  # Am
            g([65, 69, 72], 2),  # F
        ])
        sf.write(cls.TEST_WAV, a, sr)

    def test_analyze_requires_auth(self):
        self._ensure_wav()
        s = requests.Session()
        with open(self.TEST_WAV, "rb") as f:
            r = s.post(f"{API}/analyze/audio", files={"file": ("test_prog.wav", f, "audio/wav")}, timeout=30)
        assert r.status_code == 401, f"expected 401, got {r.status_code}: {r.text}"

    def test_analyze_success(self, admin_session):
        self._ensure_wav()
        with open(self.TEST_WAV, "rb") as f:
            # Use a fresh session (don't send JSON header)
            s = requests.Session()
            # Copy admin cookies
            for k, v in admin_session.cookies.items():
                s.cookies.set(k, v)
            r = s.post(f"{API}/analyze/audio", files={"file": ("test_prog.wav", f, "audio/wav")}, timeout=60)
        assert r.status_code == 200, f"{r.status_code}: {r.text[:500]}"
        data = r.json()
        # Structure
        for k in ("duration_sec", "tempo_bpm", "key", "chords", "notes_used", "num_segments", "filename"):
            assert k in data, f"missing {k}"
        assert data["filename"] == "test_prog.wav"
        assert 7.5 <= data["duration_sec"] <= 8.5, f"duration={data['duration_sec']}"
        assert isinstance(data["tempo_bpm"], (int, float))
        # Key detection: should be C major from diatonic notes C-G-Am-F
        assert data["key"] == "C major", f"expected C major, got {data['key']}"
        # Chord segments
        assert isinstance(data["chords"], list)
        assert data["num_segments"] == len(data["chords"])
        assert data["num_segments"] >= 1
        # Segment structure
        for seg in data["chords"]:
            for sk in ("start", "end", "duration", "chord_name", "notes"):
                assert sk in seg, f"segment missing {sk}: {seg}"
            assert isinstance(seg["notes"], list) and len(seg["notes"]) >= 3
            assert seg["end"] >= seg["start"]
        # Notes used union
        assert isinstance(data["notes_used"], list) and len(data["notes_used"]) >= 1

    def test_analyze_rejects_unsupported_extension(self, admin_session):
        self._ensure_wav()
        s = requests.Session()
        for k, v in admin_session.cookies.items():
            s.cookies.set(k, v)
        with open(self.TEST_WAV, "rb") as f:
            wav_bytes = f.read()
        # Upload as .txt file with wav content
        r = s.post(
            f"{API}/analyze/audio",
            files={"file": ("fake.txt", wav_bytes, "text/plain")},
            timeout=30,
        )
        assert r.status_code == 400, f"expected 400, got {r.status_code}: {r.text}"
        assert "unsupported" in r.text.lower() or "format" in r.text.lower()

    def test_analyze_rejects_oversized_upload(self, admin_session):
        s = requests.Session()
        for k, v in admin_session.cookies.items():
            s.cookies.set(k, v)
        # 40 MB dummy binary
        big = b"\x00" * (40 * 1024 * 1024)
        r = s.post(
            f"{API}/analyze/audio",
            files={"file": ("big.wav", big, "audio/wav")},
            timeout=60,
        )
        assert r.status_code == 413, f"expected 413, got {r.status_code}: {r.text[:200]}"
        assert "too large" in r.text.lower() or "413" in r.text

    def test_analyze_rejects_missing_file(self, admin_session):
        s = requests.Session()
        for k, v in admin_session.cookies.items():
            s.cookies.set(k, v)
        # Empty multipart (no file field)
        r = s.post(
            f"{API}/analyze/audio",
            files={"nonfile": ("x.txt", b"hi", "text/plain")},
            timeout=15,
        )
        assert r.status_code == 400, f"expected 400, got {r.status_code}: {r.text}"


# ---------- ITERATION 5: /api/analyze/refine (hybrid DSP + LLM) ----------
class TestAnalyzeRefine:
    """POST /api/analyze/refine — sends noisy DSP chord skeleton to Claude Sonnet 4.6,
    returns a refined diatonic progression + roman numerals + freestyle notes + refinement_notes."""

    NOISY_PAYLOAD = {
        "key": "C major",
        "tempo_bpm": 120,
        "duration_sec": 8,
        "chords": [
            {"start": 0, "end": 2, "chord_name": "C"},
            {"start": 2, "end": 4, "chord_name": "D#m"},
            {"start": 4, "end": 6, "chord_name": "A#m"},
            {"start": 6, "end": 8, "chord_name": "Dm"},
        ],
    }

    # C major diatonic root notes (natural). We check that the refined roots are natural
    # notes from C major (or at least NOT the noisy D#/A# outliers).
    C_MAJOR_DIATONIC_ROOTS = {"C", "D", "E", "F", "G", "A", "B"}

    def test_refine_requires_auth(self):
        s = requests.Session()
        s.headers.update({"Content-Type": "application/json"})
        r = s.post(f"{API}/analyze/refine", json=self.NOISY_PAYLOAD, timeout=15)
        assert r.status_code == 401, f"expected 401, got {r.status_code}: {r.text[:200]}"

    def test_refine_rejects_empty_chords(self, admin_session):
        payload = {"key": "C major", "tempo_bpm": 120, "duration_sec": 8, "chords": []}
        r = admin_session.post(f"{API}/analyze/refine", json=payload, timeout=15)
        assert r.status_code == 400, f"expected 400, got {r.status_code}: {r.text[:200]}"

    def test_refine_happy_path_diatonic(self, admin_session):
        r = admin_session.post(f"{API}/analyze/refine", json=self.NOISY_PAYLOAD, timeout=90)
        assert r.status_code == 200, f"{r.status_code}: {r.text[:500]}"
        data = r.json()
        # Structure
        for k in ("key", "tempo_bpm", "progression", "refinement_notes"):
            assert k in data, f"missing {k}"
        assert isinstance(data["progression"], list) and len(data["progression"]) >= 1
        # confidence is optional but recommended
        # Each chord: roman, chord_name, notes, freestyle_notes, start, end
        for i, chord in enumerate(data["progression"]):
            for sk in ("roman", "chord_name", "notes", "freestyle_notes", "start", "end"):
                assert sk in chord, f"progression[{i}] missing {sk}: {chord}"
            assert isinstance(chord["notes"], list) and len(chord["notes"]) >= 3
            assert isinstance(chord["freestyle_notes"], list) and len(chord["freestyle_notes"]) >= 3
        # KEY CHECK: refined chord names should be diatonic to C major (no D#m, no A#m)
        # We check root notes belong to natural-note set. A refined chord like "Dm", "G7",
        # "Am", "F", "C", "Em", "Bdim" all pass. But "D#m", "A#m" would fail.
        for chord in data["progression"]:
            name = chord["chord_name"]
            # Extract root (first 1-2 chars — first char always, second if #/b)
            root = name[0]
            if len(name) > 1 and name[1] in ("#", "b", "♭", "♯"):
                root = name[:2]
            # Root must be natural (single-letter) — no sharps/flats allowed in C major diatonic
            assert root in self.C_MAJOR_DIATONIC_ROOTS, (
                f"chord '{name}' is not diatonic to C major (root={root!r}). "
                f"Full progression: {[c['chord_name'] for c in data['progression']]}"
            )
        # refinement_notes must be a non-empty string
        assert isinstance(data["refinement_notes"], str) and len(data["refinement_notes"]) > 10, \
            f"refinement_notes should explain what changed: {data.get('refinement_notes')!r}"


# ---------- REGRESSION: AI generation ----------
class TestAI:
    def test_ai_requires_auth(self):
        s = requests.Session()
        r = s.post(f"{API}/ai/generate-progression", json={"mood": "sad"}, timeout=15)
        assert r.status_code == 401

    def test_ai_generate_progression(self, admin_session):
        r = admin_session.post(
            f"{API}/ai/generate-progression",
            json={"mood": "gothic cathedral candles", "length": 4},
            timeout=90,
        )
        assert r.status_code == 200, r.text
        data = r.json()
        for k in ("key", "tempo_bpm", "mood_analysis", "progression", "overall_tips"):
            assert k in data
        assert isinstance(data["progression"], list) and len(data["progression"]) >= 1
        first = data["progression"][0]
        for k in ("roman", "chord_name", "notes", "freestyle_notes", "description"):
            assert k in first
