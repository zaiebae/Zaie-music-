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

// Format error detail from FastAPI (may be str, array, or object)
export function formatApiError(detail) {
  if (detail == null) return "Something went wrong.";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map(e => e?.msg || JSON.stringify(e)).join(" ");
  if (detail?.msg) return detail.msg;
  return String(detail);
}
