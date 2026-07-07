from dotenv import load_dotenv
from pathlib import Path
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import json
import logging
import re
import uuid
import httpx
from contextlib import asynccontextmanager
from datetime import datetime, timezone, timedelta
from typing import Optional, List

from fastapi import FastAPI, APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, EmailStr, Field

from auth_utils import (
    hash_password, verify_password, create_access_token, create_refresh_token,
    new_user_id, set_auth_cookies, set_session_cookie, clear_auth_cookies,
    resolve_user,
)
from music_data import (
    SCALES, CHORDS, PROGRESSIONS, scale_notes, chord_notes, normalize_note, NOTES,
    MODE_THEORY, CHORD_TYPICAL_SCALES, diatonic_in_key, note_to_midi,
    expand_progression,
)
from audio_analysis import analyze_audio
from gamification import (
    xp_delta_for, level_from_xp, next_level_xp, level_start_xp,
    belt_from_level, combo_multiplier,
)

# --- Clients ---
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY")
EMERGENT_AUTH_SESSION_URL = "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data"

# --- App / Router ---
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    await db.users.create_index("email", unique=True)
    await db.users.create_index("user_id", unique=True)
    await db.user_sessions.create_index("session_token", unique=True)
    await db.saved_progressions.create_index([("user_id", 1), ("created_at", -1)])
    await db.shares.create_index("slug", unique=True)
    await db.shares.create_index("favorite_id")
    # TTL: auto-delete login attempts after 30 min
    await db.login_attempts.create_index("timestamp", expireAfterSeconds=1800)

    admin_email = os.environ.get("ADMIN_EMAIL", "admin@nocturne.app").lower()
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    if not await db.users.find_one({"email": admin_email}):
        await db.users.insert_one({
            "user_id": new_user_id(),
            "email": admin_email,
            "name": "Admin",
            "picture": None,
            "password_hash": hash_password(admin_password),
            "auth_provider": "password",
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        logger.info("Seeded admin user %s", admin_email)

    yield
    # Shutdown
    client.close()


app = FastAPI(title="Nocturne API", lifespan=lifespan)
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("nocturne")

# --- Brute-force lockout config ---
MAX_LOGIN_ATTEMPTS = 5
LOCKOUT_WINDOW_MINUTES = 15


# --- Models ---
class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: Optional[str] = None


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class GenerateIn(BaseModel):
    mood: str
    key: Optional[str] = None
    length: int = 4


class SaveProgressionIn(BaseModel):
    name: str
    mood: Optional[str] = None
    key: str
    chords: list  # list of dicts (roman, chord_name, notes, freestyle_notes, description)
    overall_tips: Optional[str] = None


# --- Auth: current user dependency ---
async def current_user(request: Request) -> dict:
    return await resolve_user(request, db)


# --- Health ---
@api.get("/")
async def root():
    return {"message": "Nocturne — AI piano companion"}


# --- Email / Password Auth ---
@api.post("/auth/register")
async def register(payload: RegisterIn, response: Response):
    email = payload.email.lower().strip()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email already registered")
    user_id = new_user_id()
    doc = {
        "user_id": user_id,
        "email": email,
        "name": payload.name or email.split("@")[0],
        "picture": None,
        "password_hash": hash_password(payload.password),
        "auth_provider": "password",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one(doc)
    access = create_access_token(user_id, email)
    refresh = create_refresh_token(user_id)
    set_auth_cookies(response, access, refresh)
    return {"user_id": user_id, "email": email, "name": doc["name"], "picture": None}


@api.post("/auth/login")
async def login(payload: LoginIn, response: Response):
    email = payload.email.lower().strip()
    now = datetime.now(timezone.utc)
    window_start = now - timedelta(minutes=LOCKOUT_WINDOW_MINUTES)

    # Brute-force check: recent failures for this email
    failed_count = await db.login_attempts.count_documents({
        "email": email,
        "timestamp": {"$gte": window_start},
    })
    if failed_count >= MAX_LOGIN_ATTEMPTS:
        raise HTTPException(
            status_code=429,
            detail=f"Too many failed attempts. Please wait {LOCKOUT_WINDOW_MINUTES} minutes and try again.",
        )

    user = await db.users.find_one({"email": email})
    if not user or not user.get("password_hash") or not verify_password(payload.password, user["password_hash"]):
        await db.login_attempts.insert_one({"email": email, "timestamp": now})
        raise HTTPException(status_code=401, detail="Invalid credentials")

    # Success — clear failed attempts
    await db.login_attempts.delete_many({"email": email})

    access = create_access_token(user["user_id"], email)
    refresh = create_refresh_token(user["user_id"])
    set_auth_cookies(response, access, refresh)
    return {
        "user_id": user["user_id"], "email": email,
        "name": user.get("name"), "picture": user.get("picture"),
    }


@api.post("/auth/logout")
async def logout(request: Request, response: Response):
    # Also invalidate google session if present
    st = request.cookies.get("session_token")
    if st:
        await db.user_sessions.delete_one({"session_token": st})
    clear_auth_cookies(response)
    return {"ok": True}


@api.get("/auth/me")
async def me(user: dict = Depends(current_user)):
    return {
        "user_id": user["user_id"],
        "email": user.get("email"),
        "name": user.get("name"),
        "picture": user.get("picture"),
    }


# --- Google Auth Callback ---
@api.post("/auth/google/session")
async def google_session(request: Request, response: Response):
    body = await request.json()
    session_id = body.get("session_id")
    if not session_id:
        raise HTTPException(status_code=400, detail="Missing session_id")
    async with httpx.AsyncClient(timeout=15.0) as http:
        r = await http.get(EMERGENT_AUTH_SESSION_URL, headers={"X-Session-ID": session_id})
    if r.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid session_id")
    data = r.json()
    email = data["email"].lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        user_id = existing["user_id"]
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"name": data.get("name"), "picture": data.get("picture")}},
        )
    else:
        user_id = new_user_id()
        await db.users.insert_one({
            "user_id": user_id,
            "email": email,
            "name": data.get("name"),
            "picture": data.get("picture"),
            "password_hash": None,
            "auth_provider": "google",
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
    session_token = data["session_token"]
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": expires_at.isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    set_session_cookie(response, session_token)
    return {
        "user_id": user_id, "email": email,
        "name": data.get("name"), "picture": data.get("picture"),
    }


# --- Music Library Endpoints ---
@api.get("/music/notes")
async def get_notes():
    return {"notes": NOTES}


@api.get("/music/scales")
async def get_scales(root: str = "C"):
    root = normalize_note(root)
    return {
        "root": root,
        "scales": [
            {**s, "notes": scale_notes(root, s["intervals"]),
             "theory": MODE_THEORY.get(s["id"], {})}
            for s in SCALES
        ],
    }


@api.get("/music/chords")
async def get_chords(root: str = "C"):
    root = normalize_note(root)
    return {
        "root": root,
        "chords": [
            {**c, "notes": chord_notes(root, c["intervals"]),
             "typical_scales": CHORD_TYPICAL_SCALES.get(c["id"], [])}
            for c in CHORDS
        ],
    }


@api.get("/music/key/{root}/{quality}")
async def get_key(root: str, quality: str):
    if quality not in ("major", "minor"):
        raise HTTPException(status_code=400, detail="quality must be 'major' or 'minor'")
    return diatonic_in_key(root, quality)


@api.get("/music/progressions")
async def get_progressions():
    items = []
    for p in PROGRESSIONS:
        items.append({
            **p,
            "chords": expand_progression(p["roman"], p["key"]),
        })
    return {"progressions": items}


# --- AI Chord Progression Generator ---
SYSTEM_PROMPT = """You are Nocturne, an expert pianist, music theorist, and composer with a gothic aesthetic sensibility.
A user will describe a mood, vibe, scene, or feeling. You will design a chord progression on the piano that captures it,
and for EACH chord, list the specific notes a beginner-to-intermediate player can freestyle / improvise with
while that chord is being held.

STRICT OUTPUT RULES:
- Respond with a SINGLE JSON object only. No prose before or after. No markdown fences.
- Use these note names only: C, C#, D, D#, E, F, F#, G, G#, A, A#, B (use sharps, never flats).
- Use realistic keys and chord qualities. Prefer 4-8 chord progressions unless asked otherwise.
- Each chord's "notes" must be the actual chord tones. "freestyle_notes" must be the safe/expressive
  scale notes that work over that chord (typically 5-7 notes drawn from the underlying key or
  chord-scale). Include a short reason in "description" for why this chord serves the mood.

Schema:
{
  "key": "string like 'A minor' or 'F# major'",
  "tempo_bpm": integer,
  "mood_analysis": "1-2 sentences reflecting the user's vibe",
  "progression": [
    {
      "roman": "e.g. i, IV, V7, bVII",
      "chord_name": "e.g. Am, Fmaj7, E7",
      "notes": ["A","C","E"],
      "freestyle_notes": ["A","B","C","D","E","F","G"],
      "description": "why this chord fits + a tiny playing tip"
    }
  ],
  "overall_tips": "2-4 sentences with rhythm, voicing, and dynamics advice"
}
"""


def _extract_json(text: str) -> dict:
    text = text.strip()
    # Strip markdown fences if present
    text = re.sub(r"^```(?:json)?\s*", "", text)
    text = re.sub(r"\s*```$", "", text)
    # Grab first {...} block
    m = re.search(r"\{.*\}", text, flags=re.S)
    if not m:
        raise ValueError("No JSON object in model output")
    return json.loads(m.group(0))


@api.post("/ai/generate-progression")
async def generate_progression(payload: GenerateIn, user: dict = Depends(current_user)):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="LLM key not configured")

    from emergentintegrations.llm.chat import LlmChat, UserMessage

    session_id = f"nocturne_{user['user_id']}_{uuid.uuid4().hex[:8]}"
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_id,
        system_message=SYSTEM_PROMPT,
    ).with_model("anthropic", "claude-sonnet-4-6")

    user_text = f"Mood / vibe: {payload.mood}\n"
    if payload.key:
        user_text += f"Suggested key: {payload.key}\n"
    user_text += f"Desired length: {payload.length} chords\n"
    user_text += "Return the JSON now."

    try:
        response_text = await chat.send_message(UserMessage(text=user_text))
    except Exception as e:
        logger.exception("LLM error")
        raise HTTPException(status_code=502, detail=f"AI generation failed: {e}")

    try:
        data = _extract_json(response_text)
    except Exception as e:
        logger.error("Bad JSON from model: %s", response_text[:500])
        raise HTTPException(status_code=502, detail=f"AI returned invalid format: {e}")

    return data


# --- Saved Favorites ---
@api.get("/favorites")
async def list_favorites(user: dict = Depends(current_user)):
    docs = await db.saved_progressions.find(
        {"user_id": user["user_id"]}, {"_id": 0}
    ).sort("created_at", -1).to_list(500)
    return {"items": docs}


@api.post("/favorites")
async def save_favorite(payload: SaveProgressionIn, user: dict = Depends(current_user)):
    doc = {
        "id": f"fav_{uuid.uuid4().hex[:12]}",
        "user_id": user["user_id"],
        "name": payload.name,
        "mood": payload.mood,
        "key": payload.key,
        "chords": payload.chords,
        "overall_tips": payload.overall_tips,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.saved_progressions.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.delete("/favorites/{fav_id}")
async def delete_favorite(fav_id: str, user: dict = Depends(current_user)):
    r = await db.saved_progressions.delete_one({"id": fav_id, "user_id": user["user_id"]})
    if r.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Not found")
    return {"ok": True}


# --- MIDI Export ---
class MidiExportIn(BaseModel):
    name: str = "progression"
    key: Optional[str] = None
    chords: list  # list of {chord_name, notes}
    tempo_bpm: int = 90


@api.post("/midi/export")
async def midi_export(payload: MidiExportIn):
    """Generate a downloadable MIDI file from a chord progression.
    Two tracks: bass root notes + block chords held for 1 bar each.
    """
    import mido
    from fastapi.responses import Response

    ticks_per_beat = 480
    mid = mido.MidiFile(ticks_per_beat=ticks_per_beat)
    tempo = mido.bpm2tempo(payload.tempo_bpm)

    # Chord track
    ct = mido.MidiTrack()
    ct.append(mido.MetaMessage("set_tempo", tempo=tempo, time=0))
    ct.append(mido.MetaMessage("track_name", name=(payload.name or "chords")[:60], time=0))

    # Bass track
    bt = mido.MidiTrack()
    bt.append(mido.MetaMessage("track_name", name="bass", time=0))

    bar_ticks = ticks_per_beat * 4  # 4/4

    for c in payload.chords:
        notes = c.get("notes") or []
        if not notes:
            continue
        # Chord voicing in octave 4
        chord_midi = []
        last_idx = -1
        oct = 4
        for n in notes:
            n_norm = normalize_note(n)
            if n_norm not in NOTES:
                continue
            idx = NOTES.index(n_norm)
            if idx <= last_idx:
                oct += 1
            chord_midi.append(note_to_midi(n_norm, oct))
            last_idx = idx

        # Bass = root two octaves below
        bass_midi = note_to_midi(notes[0], 2)

        # Chord: all on at 0, all off after bar
        for i, m in enumerate(chord_midi):
            ct.append(mido.Message("note_on", note=m, velocity=72, time=0))
        for i, m in enumerate(chord_midi):
            ct.append(mido.Message("note_off", note=m, velocity=0, time=bar_ticks if i == 0 else 0))

        bt.append(mido.Message("note_on", note=bass_midi, velocity=90, time=0))
        bt.append(mido.Message("note_off", note=bass_midi, velocity=0, time=bar_ticks))

    mid.tracks.append(ct)
    mid.tracks.append(bt)

    from io import BytesIO
    buf = BytesIO()
    mid.save(file=buf)
    filename = re.sub(r"[^A-Za-z0-9_-]+", "_", payload.name or "progression").strip("_")[:40] or "progression"
    return Response(
        content=buf.getvalue(),
        media_type="audio/midi",
        headers={"Content-Disposition": f'attachment; filename="{filename}.mid"'},
    )


# --- Sharing ---
class ShareCreateIn(BaseModel):
    favorite_id: str


@api.post("/share")
async def create_share(payload: ShareCreateIn, user: dict = Depends(current_user)):
    fav = await db.saved_progressions.find_one(
        {"id": payload.favorite_id, "user_id": user["user_id"]}, {"_id": 0}
    )
    if not fav:
        raise HTTPException(status_code=404, detail="Progression not found")
    # Reuse existing share slug if any
    existing = await db.shares.find_one({"favorite_id": fav["id"]}, {"_id": 0})
    if existing:
        return {"slug": existing["slug"]}
    slug = uuid.uuid4().hex[:10]
    await db.shares.insert_one({
        "slug": slug,
        "favorite_id": fav["id"],
        "owner_id": user["user_id"],
        "owner_name": user.get("name") or user.get("email"),
        "created_at": datetime.now(timezone.utc).isoformat(),
        "payload": {
            "name": fav.get("name"),
            "mood": fav.get("mood"),
            "key": fav.get("key"),
            "chords": fav.get("chords"),
            "overall_tips": fav.get("overall_tips"),
        },
    })
    return {"slug": slug}


@api.get("/share/{slug}")
async def get_share(slug: str):
    doc = await db.shares.find_one({"slug": slug}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Not found")
    return doc


import random as _rand


# --- Audio → Chord Analysis ---
MAX_UPLOAD_MB = 30
ALLOWED_AUDIO_EXT = {".mp3", ".wav", ".m4a", ".ogg", ".flac", ".aac", ".aiff"}


@api.post("/analyze/audio")
async def analyze_audio_endpoint(request: Request, user: dict = Depends(current_user)):
    """Accept a multipart audio upload; return detected key, tempo and chord timeline."""
    from fastapi import UploadFile, File  # local import to keep top clean
    import tempfile
    import os as _os

    form = await request.form()
    upload = form.get("file")
    if upload is None or not hasattr(upload, "filename"):
        raise HTTPException(status_code=400, detail="No file uploaded")

    filename = upload.filename or "audio"
    ext = _os.path.splitext(filename)[1].lower()
    if ext not in ALLOWED_AUDIO_EXT:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported format. Try one of: {', '.join(sorted(ALLOWED_AUDIO_EXT))}",
        )

    # Save to a tmp file so librosa can read it
    tmp = tempfile.NamedTemporaryFile(suffix=ext, delete=False)
    try:
        total = 0
        while True:
            chunk = await upload.read(1024 * 256)
            if not chunk:
                break
            total += len(chunk)
            if total > MAX_UPLOAD_MB * 1024 * 1024:
                raise HTTPException(status_code=413, detail=f"File too large (max {MAX_UPLOAD_MB} MB)")
            tmp.write(chunk)
        tmp.close()

        # Blocking DSP work — run in thread pool so we don't block the event loop
        import asyncio
        try:
            result = await asyncio.to_thread(analyze_audio, tmp.name)
        except Exception as e:
            logger.exception("Audio analysis failed")
            raise HTTPException(status_code=422, detail=f"Could not analyze this audio: {e}")

        result["filename"] = filename
        return result
    finally:
        try:
            _os.unlink(tmp.name)
        except OSError:
            pass


# --- Hybrid DSP + LLM chord refinement ---
class RefineIn(BaseModel):
    key: str
    tempo_bpm: float
    duration_sec: Optional[float] = None
    chords: list  # raw analyzer segments: [{start,end,duration,chord_name,notes}, ...]


REFINE_SYSTEM_PROMPT = """You are Nocturne, an expert pianist and music theorist.

A DSP chord recognizer has produced a NOISY chord skeleton from an audio file — with a
detected key and tempo. Your job is to REFINE this skeleton into a musically coherent,
gigging-pianist-ready progression.

Rules:
1. Return a SINGLE JSON object — no prose, no markdown fences.
2. Use ONLY sharps: C, C#, D, D#, E, F, F#, G, G#, A, A#, B.
3. Preserve the detected key unless it is clearly wrong given the chord population.
4. Replace clearly-implausible detections (out-of-key chords sandwiched by diatonic ones,
   frequent triad flips like C→D#m→F caused by weak beats) with the CLOSEST diatonic /
   likely chord in the key. Common substitutions to consider:
     - lonely bVI/bII → likely V or IV
     - sudden minor iii wedged in major → likely I or vi
     - random dim/augmented → likely V7 or the leading-tone
5. Merge back-to-back identical chords, but preserve overall length (~ same number of bars).
6. Add roman numerals against the (possibly corrected) key.
7. For EACH refined chord, include "freestyle_notes": 5-7 diatonic scale tones a beginner
   can improvise with while that chord is held.
8. Provide a short "refinement_notes" string (2-3 sentences) explaining what you cleaned
   up and why — friendly, not academic.

Schema:
{
  "key": "e.g. 'C major', 'A minor'",
  "tempo_bpm": integer,
  "progression": [
    {
      "roman": "e.g. I, IV, V7, vi",
      "chord_name": "e.g. C, F, G7, Am",
      "notes": ["C","E","G"],
      "freestyle_notes": ["C","D","E","F","G","A","B"],
      "start": <original approx start seconds>,
      "end":   <original approx end seconds>
    }
  ],
  "refinement_notes": "short explanation of what changed and why",
  "confidence": "low" | "medium" | "high"
}
"""


@api.post("/analyze/refine")
async def analyze_refine(payload: RefineIn, user: dict = Depends(current_user)):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="LLM key not configured")
    if not payload.chords:
        raise HTTPException(status_code=400, detail="No chords to refine")

    # Build a compact prompt payload — don't dump raw notes arrays if long
    raw = [
        {
            "start": round(c.get("start", 0), 2),
            "end":   round(c.get("end", 0), 2),
            "chord": c.get("chord_name", "?"),
        }
        for c in payload.chords[:64]  # cap for prompt length
    ]

    from emergentintegrations.llm.chat import LlmChat, UserMessage
    session_id = f"refine_{user['user_id']}_{uuid.uuid4().hex[:8]}"
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_id,
        system_message=REFINE_SYSTEM_PROMPT,
    ).with_model("anthropic", "claude-sonnet-4-6")

    user_text = (
        f"Detected key: {payload.key}\n"
        f"Detected tempo: {payload.tempo_bpm} bpm\n"
        f"Duration: {payload.duration_sec or 'unknown'} sec\n"
        f"Raw chord skeleton (from DSP — noisy!):\n"
        f"{json.dumps(raw, indent=2)}\n\n"
        f"Refine this into a clean, musical progression. Return the JSON now."
    )

    try:
        response_text = await chat.send_message(UserMessage(text=user_text))
    except Exception as e:
        logger.exception("Refinement LLM error")
        raise HTTPException(status_code=502, detail=f"AI refinement failed: {e}")

    try:
        data = _extract_json(response_text)
    except Exception as e:
        logger.error("Bad JSON from refinement model: %s", response_text[:500])
        raise HTTPException(status_code=502, detail=f"AI returned invalid format: {e}")

    return data


@api.get("/ear-training/prompt")
async def ear_training_prompt(mode: str = "quality", difficulty: str = "easy"):
    """Return a random ear-training challenge.

    Modes:
    - 'note'    → guess a single note (root only, all 12 chromatic notes as options)
    - 'quality' → guess the chord quality (Major/Minor/etc.)
    - 'chord'   → guess the full chord name (root + quality)
    """
    if difficulty == "hard":
        chord_pool = ["maj","min","dim","aug","sus2","sus4","maj7","min7","dom7","m7b5","dim7"]
    elif difficulty == "medium":
        chord_pool = ["maj","min","dim","aug","maj7","min7","dom7"]
    else:
        chord_pool = ["maj","min","dim","aug"]

    if mode == "note":
        # Difficulty: easy = natural notes only, medium+ = all 12
        note_pool = ["C","D","E","F","G","A","B"] if difficulty == "easy" else NOTES
        answer_note = _rand.choice(note_pool)
        # 4 options including the answer
        distractors = [n for n in note_pool if n != answer_note]
        _rand.shuffle(distractors)
        options = [answer_note] + distractors[:3]
        _rand.shuffle(options)
        return {
            "prompt_id": uuid.uuid4().hex[:8],
            "mode": "note",
            "answer": answer_note,
            "notes": [answer_note],  # frontend plays this as a single note
            "options": [{"id": o, "label": o} for o in options],
            "display": answer_note,
        }

    # For quality & chord modes, pick chord + root
    answer_id = _rand.choice(chord_pool)
    answer_chord = next(c for c in CHORDS if c["id"] == answer_id)
    root_pool = ["C","D","E","F","G","A","B"] if difficulty != "hard" else NOTES
    root = _rand.choice(root_pool)
    tones = chord_notes(root, answer_chord["intervals"])
    chord_symbol = answer_chord.get("symbol", "")
    full_chord_name = f"{root}{chord_symbol}"

    if mode == "chord":
        # Options are full chord names — mix roots + qualities
        options = [{"id": f"{root}|{answer_id}", "label": full_chord_name}]
        seen = {(root, answer_id)}
        while len(options) < 4:
            r = _rand.choice(root_pool)
            cid = _rand.choice(chord_pool)
            if (r, cid) in seen:
                continue
            seen.add((r, cid))
            sym = next(c for c in CHORDS if c["id"] == cid).get("symbol", "")
            options.append({"id": f"{r}|{cid}", "label": f"{r}{sym}"})
        _rand.shuffle(options)
        return {
            "prompt_id": uuid.uuid4().hex[:8],
            "mode": "chord",
            "answer": f"{root}|{answer_id}",
            "root": root,
            "chord_id": answer_id,
            "chord_name": full_chord_name,
            "notes": tones,
            "options": options,
            "display": full_chord_name,
        }

    # Default: 'quality' mode
    distractor_ids = [c for c in chord_pool if c != answer_id]
    _rand.shuffle(distractor_ids)
    options_ids = [answer_id] + distractor_ids[:3]
    _rand.shuffle(options_ids)

    def format_opt(cid):
        c = next(x for x in CHORDS if x["id"] == cid)
        return {"id": cid, "label": c["name"]}

    return {
        "prompt_id": uuid.uuid4().hex[:8],
        "mode": "quality",
        "answer": answer_id,
        "root": root,
        "chord_id": answer_id,
        "chord_name": full_chord_name,
        "notes": tones,
        "options": [format_opt(o) for o in options_ids],
        "display": full_chord_name,
    }


# --- Startup / shutdown handled by lifespan (above) ---


app.include_router(api)

# --- CORS ---
frontend_url = os.environ.get("FRONTEND_URL", "").strip()
cors_env = os.environ.get("CORS_ORIGINS", "").strip()
if cors_env and cors_env != "*":
    _origins = [o.strip() for o in cors_env.split(",") if o.strip()]
elif frontend_url:
    _origins = [frontend_url]
else:
    _origins = []

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)
