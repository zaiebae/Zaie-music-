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
)

# --- Clients ---
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY")
EMERGENT_AUTH_SESSION_URL = "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data"

# --- App / Router ---
app = FastAPI(title="Nocturne API")
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("nocturne")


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
    user = await db.users.find_one({"email": email})
    if not user or not user.get("password_hash"):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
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
            {**s, "notes": scale_notes(root, s["intervals"])}
            for s in SCALES
        ],
    }


@api.get("/music/chords")
async def get_chords(root: str = "C"):
    root = normalize_note(root)
    return {
        "root": root,
        "chords": [
            {**c, "notes": chord_notes(root, c["intervals"])}
            for c in CHORDS
        ],
    }


@api.get("/music/progressions")
async def get_progressions():
    return {"progressions": PROGRESSIONS}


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


# --- Startup: indexes + admin seed ---
@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("user_id", unique=True)
    await db.user_sessions.create_index("session_token", unique=True)
    await db.saved_progressions.create_index([("user_id", 1), ("created_at", -1)])

    # Seed admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@nocturne.app").lower()
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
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


@app.on_event("shutdown")
async def shutdown():
    client.close()


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)
