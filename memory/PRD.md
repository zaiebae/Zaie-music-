# Nocturne — AI Piano Companion

## Original Problem Statement
> "Dying on the inside. Okay. So, the idea is an app that basically, like, um, it uses AI to help you, like, want to play piano better. Um, it'll, like, you tell it the mood that you want or the, like, you know, the vibes that you want to go for, and it'll generate, um, chord progressions and, for each chord, it'll tell you what notes specifically that you can play to free-, like, to freestyle in that, while playing that chord. And, um, yeah. And then I wanted to, like, show you, like, all the scales, all the keys, all the, all the, like, possible chord progressions that you could do, like everything to know the, like, the basics of piano."

## User Choices
- Aesthetic: dark, moody, **gothic** with **emerald green** accents.
- Accounts: yes — save progressions.
- Auth methods: **both** email/password (JWT) and Google (Emergent-managed).
- AI: agent's pick → **Claude Sonnet 4.6** via Emergent Universal Key.

## Architecture
- **Frontend**: React 19 + React Router + Tailwind + shadcn/ui + Framer Motion + Tone.js + Phosphor Icons.
- **Backend**: FastAPI + Motor (MongoDB) + PyJWT + bcrypt + emergentintegrations (Anthropic).
- **Auth**: JWT cookies (access/refresh) *and* Emergent Google session tokens coexist. `resolve_user` accepts either.
- **Fonts**: Cormorant Garamond (serif headings), Outfit (body), JetBrains Mono (chord data).

## Personas
- **Beginner pianist** — wants theory scaffolding, hears chords/scales, learns by playing.
- **Songwriter / composer** — describes a vibe, wants a starting progression + freestyle notes to jam over.

## Implemented (2026-02)
- Landing page with hero, chord preview, interactive playable piano and feature bento grid.
- Auth: register / login / logout / me / Google session — httpOnly cookies, admin seed on startup.
- AI Generator: `POST /api/ai/generate-progression` (Claude Sonnet 4.6) returns structured JSON — key, mood analysis, chords with per-chord freestyle notes, tips.
- Scales library — 15 scales × 12 roots, backend-computed transposition, piano visualizer.
- Chords library — 16 qualities × 12 roots, playable + arpeggiate.
- Progressions library — 10 iconic patterns (I-V-vi-IV, ii-V-I, 12-bar blues, etc.).
- Saved favorites — save/list/delete/play any generated progression.
- Interactive piano component (Tone.js AM-triangle synth + reverb + chorus) with root/chord/freestyle highlight states.
- All endpoints `/api`-prefixed, cookies SameSite=None+Secure, CORS credentials enabled.
- Test coverage: 21/21 pytest + full Playwright flow — **100% pass**.

## Backlog (P0/P1/P2)
- **P1** — Password reset flow (forgot-password / reset-password endpoints).
- **P1** — Login rate-limiting / brute-force lockout (5 attempts / 15 min).
- **P1** — MIDI keyboard input (WebMIDI) so users can play along on a real keyboard.
- **P1** — Refresh-token flow that silently rotates access_token when expired.
- **P2** — Ear-training mode: play a chord, ask the user to identify it.
- **P2** — Export progressions to MIDI file / share as public link.
- **P2** — Modal explanations & chord-scale relationships (e.g. show why Lydian pairs with Cmaj7).
- **P2** — Migrate to FastAPI lifespan context (deprecated `on_event`).
- **P2** — Pydantic-validate LLM JSON output for extra safety.

## Test Credentials
See `/app/memory/test_credentials.md`. Admin: `admin@nocturne.app` / `admin123`.
