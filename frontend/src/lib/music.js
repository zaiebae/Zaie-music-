// Client-side music helpers (mirror the backend note math)
export const NOTES = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
export const ALIASES = { Db:"C#", Eb:"D#", Gb:"F#", Ab:"G#", Bb:"A#" };

export function normalize(n) {
  if (!n) return n;
  return ALIASES[n] || n;
}

export function noteIndex(n) {
  return NOTES.indexOf(normalize(n));
}

export function isBlack(n) {
  return normalize(n).includes("#");
}

// Convert (note, octave) → Tone.js pitch string ("C#4"), keeping octave with sharps
export function toPitch(note, octave) {
  return `${normalize(note)}${octave}`;
}

// MIDI helpers
export function midiToPitch(midi) {
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTES[midi % 12]}${octave}`;
}
export function midiToNoteName(midi) {
  return NOTES[midi % 12];
}

// Build a keyboard layout across octave range
export function buildKeyboard(startOctave = 3, octaveCount = 2) {
  const keys = [];
  for (let o = startOctave; o < startOctave + octaveCount; o++) {
    for (const n of NOTES) {
      keys.push({ note: n, octave: o, id: `${n}${o}` });
    }
  }
  return keys;
}

// Parse a chord name like "Am7", "Bm7♭5", "G7", "F#maj7", "C°" into note letters.
export function chordNameToNotes(name) {
  if (!name) return [];
  const rootMatch = name.match(/^([A-G])(#|b)?/);
  if (!rootMatch) return [];
  let root = rootMatch[1] + (rootMatch[2] || "");
  root = ALIASES[root] || root;
  const rootIdx = NOTES.indexOf(root);
  if (rootIdx < 0) return [];
  const suffix = name.slice(rootMatch[0].length);
  const SUFFIX_INTERVALS = {
    "": [0,4,7], m: [0,3,7], "°": [0,3,6], "+": [0,4,8],
    maj7: [0,4,7,11], m7: [0,3,7,10], "7": [0,4,7,10],
    "m7♭5": [0,3,6,10], "m7b5": [0,3,6,10], "°7": [0,3,6,9],
    sus2: [0,2,7], sus4: [0,5,7], add9: [0,4,7,14],
    maj9: [0,4,7,11,14], m9: [0,3,7,10,14], "9": [0,4,7,10,14],
    mMaj7: [0,3,7,11],
  };
  const intervals = SUFFIX_INTERVALS[suffix] || [0,4,7];
  return intervals.map(i => NOTES[(rootIdx + i) % 12]);
}

// Parse "D minor" / "F# major" / "Am" style keys
export function parseKeyString(key) {
  if (!key) return { root: "C", quality: "major" };
  const m = key.trim().match(/^([A-G])(#|b)?\s*(major|minor|maj|min|m)?$/i);
  if (!m) return { root: "C", quality: "major" };
  const root = normalize(m[1] + (m[2] || ""));
  const raw = (m[3] || "").toLowerCase();
  const quality = raw.startsWith("m") ? "minor" : "major";
  return { root, quality };
}

// Transpose a chord name by semitones
export function transposeChordName(name, semitones) {
  const m = name.match(/^([A-G])(#|b)?(.*)$/);
  if (!m) return name;
  const root = normalize(m[1] + (m[2] || ""));
  const idx = NOTES.indexOf(root);
  if (idx < 0) return name;
  const newRoot = NOTES[(idx + semitones + 120) % 12];
  return newRoot + (m[3] || "");
}

// Transpose a note letter by semitones
export function transposeNote(note, semitones) {
  const idx = NOTES.indexOf(normalize(note));
  if (idx < 0) return note;
  return NOTES[(idx + semitones + 120) % 12];
}

// Format error detail from FastAPI (may be str, array, or object)
export function formatApiError(detail) {
  if (detail == null) return "Something went wrong.";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map(e => e?.msg || JSON.stringify(e)).join(" ");
  if (detail?.msg) return detail.msg;
  return String(detail);
}
