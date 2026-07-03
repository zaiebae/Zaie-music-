"""Audio → chord progression recognition using librosa DSP.

Approach:
1. Load audio (mono, 22050 Hz), limit to 5 minutes.
2. Estimate tempo + beat frames (librosa.beat.beat_track).
3. Compute chroma_cqt (12-pitch class energy over time).
4. Beat-sync chroma → one chroma vector per beat.
5. Template match against 24 major/minor triads → 1 chord per beat.
6. Median-filter for stability, then merge consecutive duplicates into segments.
7. Detect key via Krumhansl-Schmuckler correlation.
"""
from __future__ import annotations
import numpy as np
import librosa
from music_data import NOTES, chord_notes

# --- Triad templates (12 major + 12 minor) ---
MAJ_TEMPLATE = np.array([1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0], dtype=float)
MIN_TEMPLATE = np.array([1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0], dtype=float)


def _build_templates():
    templates = np.zeros((24, 12), dtype=float)
    labels = []
    for i in range(12):
        templates[i] = np.roll(MAJ_TEMPLATE, i)
        labels.append(NOTES[i])              # e.g. "C" (major triad)
        templates[12 + i] = np.roll(MIN_TEMPLATE, i)
        labels.append(f"{NOTES[i]}m")        # e.g. "Cm"
    # L2-normalize each template
    templates = templates / np.linalg.norm(templates, axis=1, keepdims=True)
    return templates, labels


_TEMPLATES, _LABELS = _build_templates()

# --- Krumhansl-Schmuckler key profiles ---
_KRUM_MAJOR = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
_KRUM_MINOR = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
_KRUM_MAJOR = _KRUM_MAJOR / np.linalg.norm(_KRUM_MAJOR)
_KRUM_MINOR = _KRUM_MINOR / np.linalg.norm(_KRUM_MINOR)


def _detect_key(chroma_mean: np.ndarray) -> str:
    v = chroma_mean / (np.linalg.norm(chroma_mean) + 1e-9)
    best = ("C major", -1.0)
    for i in range(12):
        rotated_maj = np.roll(_KRUM_MAJOR, i)
        rotated_min = np.roll(_KRUM_MINOR, i)
        sm = float(np.dot(v, rotated_maj))
        smi = float(np.dot(v, rotated_min))
        if sm > best[1]:
            best = (f"{NOTES[i]} major", sm)
        if smi > best[1]:
            best = (f"{NOTES[i]} minor", smi)
    return best[0]


def _median_filter_labels(indices: np.ndarray, k: int = 3) -> np.ndarray:
    """Mode filter across a small window to smooth 1-beat outliers."""
    if len(indices) <= k:
        return indices
    out = indices.copy()
    half = k // 2
    for i in range(half, len(indices) - half):
        window = indices[i - half:i + half + 1]
        vals, counts = np.unique(window, return_counts=True)
        out[i] = vals[np.argmax(counts)]
    return out


def _chord_symbol(label: str):
    """Return (chord_name, intervals) for a template label like 'C' or 'Cm'."""
    if label.endswith("m"):
        root = label[:-1]
        return {"chord_name": f"{root}m", "notes": chord_notes(root, [0, 3, 7])}
    return {"chord_name": label, "notes": chord_notes(label, [0, 4, 7])}


def analyze_audio(file_path: str, max_duration_sec: float = 300.0) -> dict:
    """Analyze an audio file → structured chord progression + key + tempo."""
    # 1) Load (mono, 22.05 kHz)
    y, sr = librosa.load(file_path, sr=22050, mono=True, duration=max_duration_sec)
    duration = float(len(y) / sr)

    # Very short? bail with empty
    if duration < 1.0:
        return {"duration_sec": duration, "tempo_bpm": 0, "key": "Unknown",
                "chords": [], "notes_used": []}

    # 2) Tempo + beat tracking
    tempo, beat_frames = librosa.beat.beat_track(y=y, sr=sr, hop_length=512)
    # Newer librosa returns tempo as a 1-element ndarray — coerce to float safely
    tempo_val = float(np.asarray(tempo).mean()) if np.size(tempo) else 0.0
    beat_frames = np.asarray(beat_frames)
    if beat_frames.size < 4:
        # Fall back to fixed ~1s windows (hop_length=512 → ~43 frames per second at 22050 Hz)
        frames_per_second = sr // 512
        n_frames = max(1, int(np.ceil(len(y) / 512)))
        beat_frames = np.arange(0, n_frames, frames_per_second)
    beat_times = librosa.frames_to_time(beat_frames, sr=sr, hop_length=512)

    # 3) Chroma (constant-Q)
    chroma = librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=512, bins_per_octave=36)

    # 4) Beat-sync chroma (mean per beat interval)
    chroma_sync = librosa.util.sync(chroma, beat_frames, aggregate=np.mean)
    if chroma_sync.shape[1] == 0:
        return {"duration_sec": duration, "tempo_bpm": tempo_val, "key": "Unknown",
                "chords": [], "notes_used": []}

    # Normalize each beat's chroma vector
    norms = np.linalg.norm(chroma_sync, axis=0, keepdims=True) + 1e-9
    chroma_norm = chroma_sync / norms

    # 5) Template matching (cosine similarity — templates are already normalized)
    scores = _TEMPLATES @ chroma_norm   # (24, N_beats)
    best_idx = np.argmax(scores, axis=0)

    # 6) Smooth
    best_idx = _median_filter_labels(best_idx, k=3)

    # Compute beat end times so we can build segments
    beat_ends = np.concatenate([beat_times[1:], [duration]])

    # 7) Merge consecutive identical labels into segments
    segments = []
    current_label = int(best_idx[0])
    seg_start = float(beat_times[0])
    for i in range(1, len(best_idx)):
        if int(best_idx[i]) != current_label:
            seg_end = float(beat_times[i])
            info = _chord_symbol(_LABELS[current_label])
            segments.append({
                "start": round(seg_start, 3),
                "end": round(seg_end, 3),
                "duration": round(seg_end - seg_start, 3),
                **info,
            })
            current_label = int(best_idx[i])
            seg_start = seg_end
    # final segment
    seg_end = float(beat_ends[-1])
    info = _chord_symbol(_LABELS[current_label])
    segments.append({
        "start": round(seg_start, 3),
        "end": round(seg_end, 3),
        "duration": round(seg_end - seg_start, 3),
        **info,
    })

    # Filter out ultra-short blips (< 0.35s) by folding into the previous segment
    cleaned = []
    for s in segments:
        if cleaned and s["duration"] < 0.35:
            cleaned[-1]["end"] = s["end"]
            cleaned[-1]["duration"] = round(cleaned[-1]["end"] - cleaned[-1]["start"], 3)
        else:
            cleaned.append(s)

    # 8) Key detection from overall chroma mean
    key = _detect_key(chroma.mean(axis=1))

    # Union of all notes used across chords (for the highlight overlay)
    notes_used = sorted({n for seg in cleaned for n in seg["notes"]},
                       key=lambda n: NOTES.index(n))

    return {
        "duration_sec": round(duration, 2),
        "tempo_bpm": round(tempo_val, 1),
        "key": key,
        "chords": cleaned,
        "notes_used": notes_used,
        "num_segments": len(cleaned),
    }
